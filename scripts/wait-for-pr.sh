#!/usr/bin/env bash
# Wait for a condition on a pull request, polling GitHub with exponential backoff.
#
# Usage: scripts/wait-for-pr.sh <pr-number> <mode> [timeout-seconds]
#
# Modes:
#   coderabbit  Wait until CodeRabbit has posted a comment or review on the PR.
#               Prints "rate-limited" when CodeRabbit posted its notice that a limit is
#               reached, else "reviewing". Its notice that it does not review a draft does not
#               count. Default timeout: 1800 seconds.
#   checks      Wait until no check is pending. Prints "pass", or "fail" and the names
#               of the failing checks. Default timeout: 3600 seconds.
#   answered    Wait until every review thread that CodeRabbit opened is answered: the
#               thread is resolved, or its last comment is by CodeRabbit, or its last
#               comment has a reaction by CodeRabbit. Prints "answered" and the counts.
#               Run it after replying to the threads. Default timeout: 3600 seconds.
#   approved    Wait until CodeRabbit's latest approving or change-requesting review on the PR
#               is APPROVED. A plain comment review from CodeRabbit does not change that.
#               Prints "approved". Use it after posting `@coderabbitai approve`.
#               Default timeout: 3600 seconds.
#   ready       Wait until the PR passes the merge gate: not a draft, no unresolved review threads,
#               review decision not CHANGES_REQUESTED, all checks passing and merge state
#               CLEAN. Prints "ready", or "draft" at once for a draft, because waiting does
#               not make it ready for review. Default timeout: 3600 seconds.
#
# A mode whose condition is not met ends at once when the PR is merged or closed: it prints
# "merged" or "closed" and exits 1. The ready mode does so before it looks at anything else.
#
# Polling starts at 5 seconds, doubles after each poll and stops growing at 60 seconds.
# A short status line is printed to stderr on every poll; the result goes to stdout.
# Run it in the background so that other work can continue while it waits.
#
# A failed lookup is retried on the next poll. After 3 failed lookups in a row the script
# prints the error and exits 1. A successful lookup resets the count.
#
# The poller does not paginate. It reads the first 100 comments, reviews and
# review threads of the PR, and the first 50 reactions on the last comment of a thread. If a
# list that the mode depends on has more, it prints
# "error: PR #N has more than 100 <items>; the poller does not paginate" to stderr
# (50 for reactions) and exits 1.
#
# Exit codes:
#   0  The awaited condition was met (checks: all pass or skipped).
#   1  A check failed or was cancelled (checks, ready); or the PR is merged or closed and the
#      condition was not met; or the PR is a draft (ready); or the usage, the PR or the lookups
#      were invalid; or a list was too long to read.
#   2  The timeout elapsed first. Prints "timeout". If the most recent lookup had failed, it
#      prints that error and exits 1 instead, so a failing lookup is never read as a result.
#   3  The branch is behind master (ready). Prints "behind". Rebase it; waiting cannot fix it.
#
# Requires only the GitHub CLI (`gh`), authenticated, plus POSIX utilities.

set -u

if [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
  echo "usage: $0 <pr-number> <coderabbit|checks|answered|approved|ready> [timeout-seconds]" >&2
  exit 1
fi

PR=$1
MODE=$2
case $PR in
  '' | *[!0-9]*) echo "error: PR number must be numeric" >&2; exit 1 ;;
esac
case $MODE in
  coderabbit) DEFAULT_TIMEOUT=1800 ;;
  checks | answered | approved | ready) DEFAULT_TIMEOUT=3600 ;;
  *) echo "error: unknown mode '$MODE'" >&2; exit 1 ;;
esac
TIMEOUT=${3:-$DEFAULT_TIMEOUT}
case $TIMEOUT in
  '' | *[!0-9]*) echo "error: timeout must be a number of seconds" >&2; exit 1 ;;
esac
# Force base 10, so that a value such as 010 is not read as octal.
TIMEOUT=$((10#$TIMEOUT))

NWO=$(gh repo view --json nameWithOwner --jq .nameWithOwner) || exit 1
OWNER=${NWO%%/*}
REPO=${NWO#*/}

if ! gh pr view "$PR" --repo "$NWO" --json number >/dev/null 2>&1; then
  echo "error: PR #$PR not found in $NWO" >&2
  exit 1
fi

# shellcheck disable=SC2016  # The $ names are GraphQL and jq variables, not shell ones.
# One query serves every mode. The page sizes keep the query under GitHub's node limit.
QUERY='query($owner:String!,$repo:String!,$pr:Int!){
  repository(owner:$owner,name:$repo){
    pullRequest(number:$pr){
      state
      isDraft
      reviewDecision
      mergeStateStatus
      comments(first:100){pageInfo{hasNextPage} nodes{author{login} body}}
      reviews(first:100){pageInfo{hasNextPage} nodes{author{login} body state}}
      reviewThreads(first:100){
        pageInfo{hasNextPage}
        nodes{
          isResolved
          opener:comments(first:1){nodes{author{login}}}
          latest:comments(last:1){nodes{author{login} reactions(first:50){pageInfo{hasNextPage} nodes{user{login}}}}}
        }
      }
    }
  }
}'

# Every result starts with the state of the pull request and four flags: whether the comments,
# the reviews and the review threads have more than one page, and whether the reactions on the
# last comment of any unanswered thread that CodeRabbit opened do. The mode's own jq expression
# follows them.
PREFIX_JQ='"\(.state) \(.comments.pageInfo.hasNextPage) \(.reviews.pageInfo.hasNextPage) \(.reviewThreads.pageInfo.hasNextPage) \([.reviewThreads.nodes[] | select(.opener.nodes[0].author.login == "coderabbitai") | select(.isResolved | not) | select(.latest.nodes[0].author.login != "coderabbitai") | .latest.nodes[0].reactions.pageInfo.hasNextPage] | any) "'

# Prints "<number of CodeRabbit comments and reviews> <1 if any is a rate-limit notice, else 0>".
# The notice that a draft is not reviewed is skipped, because no review follows it. CodeRabbit
# replaces its text once the pull request is ready for review.
# Both notices are recognized by their form: only HTML comments come before the alert mark and
# the heading. A review can mention a draft or a limit, or quote a notice further down.
# shellcheck disable=SC2016
CODERABBIT_JQ='
  def opens_with($mark; $heading):
    (.body // "") | test("\\A(\\s|<!--[^\\n]*-->)*> \\[!\($mark)\\]\\n> ## (\($heading))");
  [(.comments.nodes[], .reviews.nodes[]) | select(.author.login == "coderabbitai")
    | select(opens_with("IMPORTANT"; "Draft PR not reviewed") | not)] as $mine
  | "\($mine | length) \([$mine[] | select(opens_with("WARNING"; "Rate limit exceeded|Review limit reached"))] | length | if . > 0 then 1 else 0 end)"'

# Prints "<CodeRabbit threads> <threads not yet answered>".
# GitHub names CodeRabbit "coderabbitai" as an author, but "coderabbitai[bot]" on a reaction.
# shellcheck disable=SC2016
ANSWERED_JQ='
  [.reviewThreads.nodes[] | select(.opener.nodes[0].author.login == "coderabbitai")] as $mine
  | [$mine[] | select(.isResolved | not)
      | select((.latest.nodes[0].author.login == "coderabbitai") | not)
      | select(([.latest.nodes[0].reactions.nodes[] | select(.user.login == "coderabbitai[bot]")] | length) == 0)] as $open
  | "\($mine | length) \($open | length)"'

# Prints the state of CodeRabbit's latest approving or change-requesting review, or NONE.
# A plain comment review does not change the approval, so it is skipped.
APPROVED_JQ='([.reviews.nodes[] | select(.author.login == "coderabbitai" and .state != "COMMENTED") | .state] | last // "NONE")'

# Prints "<whether it is a draft> <unresolved threads> <review decision> <merge state>".
GATE_JQ='"\(.isDraft) \([.reviewThreads.nodes[] | select(.isResolved | not)] | length) \(.reviewDecision // "NONE") \(.mergeStateStatus)"'

# The fetch functions set STATE and RAW (the mode's values), or CHK. They return 1 when the
# lookup failed.

# Fetch the pull request data. $1 is the jq expression for the mode's values.
fetch_pr() {
  out=$(gh api graphql -f query="$QUERY" -f owner="$OWNER" -f repo="$REPO" -F pr="$PR" \
    --jq ".data.repository.pullRequest | $PREFIX_JQ + ($1)" 2>/dev/null) || return 1
  case $out in
    "OPEN "* | "CLOSED "* | "MERGED "*) ;;
    *) return 1 ;;
  esac
  STATE=${out%% *}
  out=${out#* }
  FLAG_COMMENTS=${out%% *}
  out=${out#* }
  FLAG_REVIEWS=${out%% *}
  out=${out#* }
  FLAG_THREADS=${out%% *}
  out=${out#* }
  FLAG_REACTIONS=${out%% *}
  RAW=${out#* }
  return 0
}

# Exit 1 when the pull request is merged or closed, because no wait on it has an end.
require_open() {
  case $STATE in
    MERGED) echo "merged"; exit 1 ;;
    CLOSED) echo "closed"; exit 1 ;;
  esac
}

# Exit 1 when the pull request is a draft, because waiting does not make it ready for review.
# Only for the values of GATE_JQ.
require_no_draft() {
  case $RAW in
    "true "*) echo "draft"; exit 1 ;;
  esac
}

# Exit 1 when a list that the mode depends on is truncated. Arguments: items to check.
require_complete() {
  for item in "$@"; do
    case $item in
      comments) flag=$FLAG_COMMENTS ;;
      reviews) flag=$FLAG_REVIEWS ;;
      reactions) flag=$FLAG_REACTIONS; item="reactions on a comment" ;;
      *) flag=$FLAG_THREADS; item="review threads" ;;
    esac
    limit=100
    [ "$item" = "reactions on a comment" ] && limit=50
    if [ "$flag" = "true" ]; then
      echo "error: PR #$PR has more than $limit $item; the poller does not paginate" >&2
      exit 1
    fi
  done
}

# Fetch the check state into CHK: "<pending count> <fail count> <names of failing checks>".
# `gh pr checks` exits 8 while checks are pending, so valid output counts as success.
fetch_checks() {
  out=$(gh pr checks "$PR" --repo "$NWO" --json name,bucket --jq '
    "\([.[] | select(.bucket == "pending")] | length) \([.[] | select(.bucket == "fail" or .bucket == "cancel")] | length) \([.[] | select(.bucket == "fail" or .bucket == "cancel") | .name] | join(","))"' 2>&1)
  first=${out%% *}
  case $first in
    '' | *[!0-9]*)
      case $out in
        *"no checks reported"*) CHK="1 0 "; return 0 ;;
      esac
      return 1
      ;;
  esac
  CHK=$out
  return 0
}

DELAY=5
START=$SECONDS
FAILS=0
LAST_FAILED=0

log() {
  echo "[$(( SECONDS - START ))s] PR #$PR $MODE: $*" >&2
}

# Record the outcome of a poll's lookups. Exit 1 after 3 failures in a row.
lookup_ok() { FAILS=0; LAST_FAILED=0; }
lookup_failed() {
  FAILS=$(( FAILS + 1 ))
  LAST_FAILED=1
  log "lookup failed ($FAILS of 3)"
  if [ "$FAILS" -ge 3 ]; then
    echo "error: 3 lookups of PR #$PR failed in a row" >&2
    exit 1
  fi
}

# Sleep for the current delay (at most the time left), then grow the delay up to 60 seconds.
# Returns 1 when the timeout has elapsed.
wait_next() {
  left=$(( TIMEOUT - (SECONDS - START) ))
  if [ "$left" -le 0 ]; then
    if [ "$LAST_FAILED" = "1" ]; then
      echo "error: the timeout elapsed and the last lookup of PR #$PR had failed" >&2
      exit 1
    fi
    echo "timeout"
    return 1
  fi
  nap=$DELAY
  [ "$nap" -gt "$left" ] && nap=$left
  sleep "$nap"
  DELAY=$(( DELAY * 2 ))
  [ "$DELAY" -gt 60 ] && DELAY=60
  return 0
}

case $MODE in
  coderabbit)
    while :; do
      if fetch_pr "$CODERABBIT_JQ"; then
        lookup_ok
        require_complete comments reviews
        if [ "${RAW%% *}" -gt 0 ]; then
          if [ "${RAW#* }" = "1" ]; then
            echo "rate-limited"
          else
            echo "reviewing"
          fi
          exit 0
        fi
        require_open
        log "no CodeRabbit comment yet"
      else
        lookup_failed
      fi
      wait_next || exit 2
    done
    ;;
  checks)
    while :; do
      # The state of the pull request matters only while a check is pending.
      if fetch_checks && { [ "${CHK%% *}" = "0" ] || fetch_pr '""'; }; then
        lookup_ok
        if [ "${CHK%% *}" = "0" ]; then
          rest=${CHK#* }
          if [ "${rest%% *}" != "0" ]; then
            echo "fail"
            echo "${rest#* }"
            exit 1
          fi
          echo "pass"
          exit 0
        fi
        require_open
        log "checks pending"
      else
        lookup_failed
      fi
      wait_next || exit 2
    done
    ;;
  answered)
    while :; do
      if fetch_pr "$ANSWERED_JQ"; then
        lookup_ok
        require_complete threads reactions
        total=${RAW%% *}
        open=${RAW#* }
        if [ "$open" = "0" ]; then
          echo "answered"
          echo "coderabbit-threads=$total unanswered=0"
          exit 0
        fi
        require_open
        log "coderabbit-threads=$total unanswered=$open"
      else
        lookup_failed
      fi
      wait_next || exit 2
    done
    ;;
  approved)
    while :; do
      if fetch_pr "$APPROVED_JQ"; then
        lookup_ok
        require_complete reviews
        if [ "$RAW" = "APPROVED" ]; then
          echo "approved"
          exit 0
        fi
        require_open
        log "CodeRabbit's latest approval state: $RAW"
      else
        lookup_failed
      fi
      wait_next || exit 2
    done
    ;;
  ready)
    while :; do
      # A PR that cannot be ready ends the wait before the checks are read, whose lookup can fail.
      if fetch_pr "$GATE_JQ" && require_open && require_no_draft && fetch_checks; then
        lookup_ok
        require_complete threads
        RAW=${RAW#* }
        threads=${RAW%% *}
        rest=${RAW#* }
        decision=${rest%% *}
        merge_state=${rest#* }
        pending=${CHK%% *}
        crest=${CHK#* }
        fails=${crest%% *}
        if [ "$merge_state" = "BEHIND" ]; then
          echo "behind"
          exit 3
        fi
        if [ "$fails" != "0" ]; then
          echo "fail"
          echo "${crest#* }"
          exit 1
        fi
        if [ "$threads" = "0" ] && [ "$decision" != "CHANGES_REQUESTED" ] \
          && [ "$pending" = "0" ] && [ "$merge_state" = "CLEAN" ]; then
          echo "ready"
          exit 0
        fi
        log "unresolved-threads=$threads review-decision=$decision pending-checks=$pending merge-state=$merge_state"
      else
        lookup_failed
      fi
      wait_next || exit 2
    done
    ;;
esac
