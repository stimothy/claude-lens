#!/usr/bin/env bash
# Tests for wait-for-pr.sh.
#
# Usage: scripts/wait-for-pr.test.sh
#
# Every function whose name starts with "test_" is a test, and each one runs in a subshell with
# a directory of its own. The script under test runs unchanged, against two fakes:
#   - A `gh` that comes first on the PATH and answers from files that the test prepared, so
#     nothing reaches GitHub. It runs the script's own jq expressions on those answers.
#   - A clock that only moves when the script sleeps, so an hour of waiting takes no time.
#
# Exit codes: 0 when every test passed, 1 when a test failed or jq is missing.
#
# Requires bash and jq.

# shellcheck disable=SC2016  # The $ names in single quotes are jq variables, not shell ones.

set -u

SCRIPT="$(CDPATH='' cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)/wait-for-pr.sh"

# Usage

test_a_missing_mode_is_refused() {
  run_script 7

  assert_result 1 ""
  assert_error_output_contains "usage: "
}

test_a_fourth_argument_is_refused() {
  run_script 7 checks 60 extra

  assert_result 1 ""
  assert_error_output_contains "usage: "
}

test_a_pull_request_number_that_is_not_a_number_is_refused() {
  run_script seven checks

  assert_result 1 ""
  assert_error_output_contains "error: PR number must be numeric"
}

test_an_unknown_mode_is_refused() {
  run_script 7 merged

  assert_result 1 ""
  assert_error_output_contains "error: unknown mode 'merged'"
}

test_a_timeout_that_is_not_a_number_is_refused() {
  run_script 7 checks 5m

  assert_result 1 ""
  assert_error_output_contains "error: timeout must be a number of seconds"
}

test_an_unreachable_repository_is_an_error() {
  given_an_unreachable_repository

  run_script 7 checks

  assert_result 1 ""
  assert_error_output_contains "not logged in"
}

test_a_pull_request_that_does_not_exist_is_an_error() {
  run_script 8 checks

  assert_result 1 ""
  assert_error_output_contains "error: PR #8 not found in example-owner/example-repo"
}

# Mode: coderabbit

test_coderabbit_reports_a_review_after_a_comment_by_coderabbit() {
  given_pull_request '.comments.nodes = [comment("coderabbitai"; "Review in progress")]'

  run_script 7 coderabbit

  assert_result 0 "reviewing"
}

test_coderabbit_reports_a_review_after_a_review_by_coderabbit() {
  given_pull_request '.reviews.nodes = [review("coderabbitai"; "COMMENTED")]'

  run_script 7 coderabbit

  assert_result 0 "reviewing"
}

test_coderabbit_reports_a_rate_limit_notice() {
  given_pull_request '.comments.nodes = [comment("coderabbitai"; notice("WARNING"; "Rate limit exceeded"))]'

  run_script 7 coderabbit

  assert_result 0 "rate-limited"
}

test_coderabbit_reports_a_review_limit_notice() {
  given_pull_request '.comments.nodes = [comment("coderabbitai"; notice("WARNING"; "Review limit reached"))]'

  run_script 7 coderabbit

  assert_result 0 "rate-limited"
}

test_coderabbit_reports_a_review_when_a_comment_only_mentions_a_limit() {
  bodies=(
    '"## Walkthrough\n\nThe client waits after the rate limit is exceeded."'
    '"## Walkthrough\n\nThe script now looks for this notice:\n\n" + notice("WARNING"; "Review limit reached")'
    '"<!-- made-up marker -->\n\n> ## Review limit reached\n> \n> The page now has this heading."'
    'notice("NOTE"; "Review limit reached")'
    'notice("WARNING"; "Review skipped") + "\n> The change is about a rate limit."'
  )
  for body in "${bodies[@]}"; do
    given_pull_request '.comments.nodes = [comment("coderabbitai"; '"$body"')]'
  done

  for body in "${bodies[@]}"; do
    run_script 7 coderabbit

    assert_result 0 "reviewing"
    assert_waits ""
  done
}

test_coderabbit_reports_a_review_when_a_review_only_mentions_a_limit() {
  given_pull_request '.reviews.nodes = [review("coderabbitai"; "COMMENTED")
    | .body = "Review limit reached is a clearer name than rate limit."]'

  run_script 7 coderabbit

  assert_result 0 "reviewing"
}

test_coderabbit_ignores_what_others_write() {
  given_pull_request '.comments.nodes = [comment("someone"; "rate limit")]
    | .reviews.nodes = [review("someone"; "APPROVED")]'
  given_pull_request '.comments.nodes = [comment("someone"; "rate limit"), comment("coderabbitai"; "Hello")]'

  run_script 7 coderabbit

  assert_result 0 "reviewing"
  assert_waits "5"
}

test_coderabbit_waits_past_the_notice_that_a_draft_is_not_reviewed() {
  given_pull_request '.comments.nodes = [comment("coderabbitai"; notice("IMPORTANT"; "Draft PR not reviewed"))]'
  given_pull_request '.comments.nodes = [comment("coderabbitai"; "Currently processing new changes in this PR.")]'

  run_script 7 coderabbit

  assert_result 0 "reviewing"
  assert_waits "5"
}

test_coderabbit_counts_a_comment_that_only_mentions_drafts() {
  bodies=(
    '"This change does not touch Draft PR handling."'
    '"## Walkthrough\n\nThe script now looks for this notice:\n\n" + notice("IMPORTANT"; "Draft PR not reviewed")'
    '"<!-- made-up marker -->\n\n> ## Draft PR not reviewed\n> \n> The page now has this heading."'
    'notice("NOTE"; "Draft PR not reviewed")'
    'notice("IMPORTANT"; "Review skipped") + "\n> ## Draft PR not reviewed"'
  )
  for body in "${bodies[@]}"; do
    given_pull_request '.comments.nodes = [comment("coderabbitai"; '"$body"')]'
  done

  for body in "${bodies[@]}"; do
    run_script 7 coderabbit 0

    assert_result 0 "reviewing"
  done
}

test_coderabbit_refuses_truncated_comments() {
  given_pull_request '.comments.pageInfo.hasNextPage = true'

  run_script 7 coderabbit

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 100 comments; the poller does not paginate"
}

test_coderabbit_refuses_truncated_reviews() {
  given_pull_request '.reviews.pageInfo.hasNextPage = true'

  run_script 7 coderabbit

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 100 reviews; the poller does not paginate"
}

test_coderabbit_times_out_after_1800_seconds_by_default() {
  given_pull_request '.'
  given_a_first_sleep_that_takes 1790

  run_script 7 coderabbit

  assert_result 2 "timeout"
  assert_waits "5 10"
}

# Mode: checks

test_checks_pass_when_every_check_passed_or_was_skipped() {
  given_checks "Build=pass" "CodeRabbit=skipping"

  run_script 7 checks

  assert_result 0 "pass"
}

test_checks_name_every_check_that_failed_or_was_cancelled() {
  given_checks "Build=pass" "Markdown lint=fail" "Script tests=cancel"

  run_script 7 checks

  assert_result 1 $'fail\nMarkdown lint,Script tests'
}

test_checks_fail_when_a_check_was_only_cancelled() {
  given_checks "Build=pass" "Script tests=cancel"

  run_script 7 checks

  assert_result 1 $'fail\nScript tests'
}

test_checks_wait_for_a_pending_check_even_after_a_failure() {
  given_checks "Build=pending" "Markdown lint=fail"
  given_checks "Build=pass" "Markdown lint=fail"

  run_script 7 checks

  assert_result 1 $'fail\nMarkdown lint'
  assert_waits "5"
}

test_checks_wait_until_a_check_is_reported() {
  given_no_checks
  given_checks "Build=pass"

  run_script 7 checks

  assert_result 0 "pass"
  assert_waits "5"
}

test_checks_time_out_after_3600_seconds_by_default() {
  given_checks "Build=pending"
  given_a_first_sleep_that_takes 3590

  run_script 7 checks

  assert_result 2 "timeout"
  assert_waits "5 10"
}

# Mode: answered

test_answered_accepts_a_pull_request_without_threads() {
  given_pull_request '.'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=0 unanswered=0'
}

test_answered_accepts_a_resolved_thread() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "someone") | resolved]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=1 unanswered=0'
}

test_answered_accepts_a_last_comment_by_coderabbit() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "coderabbitai")]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=1 unanswered=0'
}

test_answered_accepts_a_reaction_by_coderabbit() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "someone") | with_reaction_by("coderabbitai[bot]")]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=1 unanswered=0'
}

test_answered_ignores_threads_that_others_opened() {
  given_pull_request '.reviewThreads.nodes = [thread("someone"; "someone")]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=0 unanswered=0'
}

test_answered_waits_for_every_thread_of_coderabbit() {
  given_pull_request '.reviewThreads.nodes = [
    thread("coderabbitai"; "someone") | with_reaction_by("someone"),
    thread("coderabbitai"; "coderabbitai")]'
  given_pull_request '.reviewThreads.nodes = [
    thread("coderabbitai"; "coderabbitai"),
    thread("coderabbitai"; "coderabbitai")]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=2 unanswered=0'
  assert_waits "5"
  assert_error_output_contains "coderabbit-threads=2 unanswered=1"
}

test_answered_refuses_truncated_threads() {
  given_pull_request '.reviewThreads.pageInfo.hasNextPage = true'

  run_script 7 answered

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 100 review threads; the poller does not paginate"
}

test_answered_refuses_truncated_reactions() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "someone")
    | .latest.nodes[0].reactions.pageInfo.hasNextPage = true]'

  run_script 7 answered

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 50 reactions on a comment; the poller does not paginate"
}

test_answered_does_not_depend_on_reactions_in_threads_that_others_opened() {
  given_pull_request '.reviewThreads.nodes = [thread("someone"; "someone")
    | .latest.nodes[0].reactions.pageInfo.hasNextPage = true]'

  run_script 7 answered

  assert_result 0 $'answered\ncoderabbit-threads=0 unanswered=0'
}

test_answered_times_out_after_3600_seconds_by_default() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "someone")]'
  given_a_first_sleep_that_takes 3590

  run_script 7 answered

  assert_result 2 "timeout"
  assert_waits "5 10"
}

# Mode: approved

test_approved_accepts_an_approval_that_replaces_a_change_request() {
  given_pull_request '.reviews.nodes = [
    review("coderabbitai"; "CHANGES_REQUESTED"),
    review("coderabbitai"; "APPROVED")]'

  run_script 7 approved

  assert_result 0 "approved"
}

test_approved_ignores_a_comment_review_after_the_approval() {
  given_pull_request '.reviews.nodes = [
    review("coderabbitai"; "APPROVED"),
    review("coderabbitai"; "COMMENTED")]'

  run_script 7 approved

  assert_result 0 "approved"
}

test_approved_waits_while_the_latest_verdict_requests_changes() {
  given_pull_request '.reviews.nodes = [
    review("coderabbitai"; "APPROVED"),
    review("coderabbitai"; "CHANGES_REQUESTED")]'
  given_pull_request '.reviews.nodes = [review("coderabbitai"; "APPROVED")]'

  run_script 7 approved

  assert_result 0 "approved"
  assert_waits "5"
}

test_approved_ignores_an_approval_by_someone_else() {
  given_pull_request '.reviews.nodes = [review("someone"; "APPROVED")]'

  run_script 7 approved 0

  assert_result 2 "timeout"
}

test_approved_refuses_truncated_reviews() {
  given_pull_request '.reviews = {pageInfo: {hasNextPage: true}, nodes: [review("coderabbitai"; "APPROVED")]}'

  run_script 7 approved

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 100 reviews; the poller does not paginate"
}

test_approved_does_not_depend_on_the_other_lists() {
  given_pull_request '.reviews.nodes = [review("coderabbitai"; "APPROVED")]
    | .comments.pageInfo.hasNextPage = true
    | .reviewThreads.pageInfo.hasNextPage = true'

  run_script 7 approved

  assert_result 0 "approved"
}

test_approved_times_out_after_3600_seconds_by_default() {
  given_pull_request '.'
  given_a_first_sleep_that_takes 3590

  run_script 7 approved

  assert_result 2 "timeout"
  assert_waits "5 10"
}

# Mode: ready

test_ready_confirms_a_pull_request_that_passes_the_merge_gate() {
  given_pull_request '.reviewThreads.nodes = [thread("coderabbitai"; "someone") | resolved]'
  given_checks "Build=pass"

  run_script 7 ready

  assert_result 0 "ready"
}

test_ready_waits_for_an_unresolved_thread_by_anyone() {
  given_pull_request '.reviewThreads.nodes = [thread("someone"; "someone")]'
  given_checks "Build=pass"

  run_script 7 ready 0

  assert_result 2 "timeout"
}

test_ready_waits_while_changes_are_requested() {
  given_pull_request '.reviewDecision = "CHANGES_REQUESTED"'
  given_checks "Build=pass"

  run_script 7 ready 0

  assert_result 2 "timeout"
}

test_ready_waits_for_a_pending_check() {
  given_pull_request '.'
  given_checks "Build=pending"

  run_script 7 ready 0

  assert_result 2 "timeout"
}

test_ready_waits_until_the_merge_state_is_clean() {
  given_pull_request '.mergeStateStatus = "BLOCKED"'
  given_checks "Build=pass"

  run_script 7 ready 0

  assert_result 2 "timeout"
}

test_ready_names_a_failed_check() {
  given_pull_request '.'
  given_checks "Build=pass" "Markdown lint=fail"

  run_script 7 ready

  assert_result 1 $'fail\nMarkdown lint'
}

test_ready_reports_a_branch_behind_master_before_anything_else() {
  given_pull_request '.mergeStateStatus = "BEHIND"'
  given_checks "Markdown lint=fail"

  run_script 7 ready

  assert_result 3 "behind"
}

test_ready_refuses_truncated_threads() {
  given_pull_request '.reviewThreads.pageInfo.hasNextPage = true'
  given_checks "Build=pass"

  run_script 7 ready

  assert_result 1 ""
  assert_error_output_contains "error: PR #7 has more than 100 review threads; the poller does not paginate"
}

test_ready_times_out_after_3600_seconds_by_default() {
  given_pull_request '.mergeStateStatus = "BLOCKED"'
  given_checks "Build=pass"
  given_a_first_sleep_that_takes 3590

  run_script 7 ready

  assert_result 2 "timeout"
  assert_waits "5 10"
}

# A pull request that is merged or closed

test_every_mode_stops_at_once_when_the_pull_request_is_merged() {
  given_a_pull_request_that_no_mode_accepts MERGED

  for mode in coderabbit checks answered approved ready; do
    run_script 7 "$mode"

    assert_result 1 "merged"
    assert_waits ""
  done
}

test_every_mode_stops_at_once_when_the_pull_request_is_closed() {
  given_a_pull_request_that_no_mode_accepts CLOSED

  for mode in coderabbit checks answered approved ready; do
    run_script 7 "$mode"

    assert_result 1 "closed"
    assert_waits ""
  done
}

test_a_pull_request_that_is_merged_during_the_wait_ends_it() {
  given_a_pull_request_that_no_mode_accepts OPEN
  given_a_pull_request_that_no_mode_accepts MERGED

  run_script 7 checks

  assert_result 1 "merged"
  assert_waits "5"
}

test_a_condition_that_is_met_counts_after_the_merge() {
  given_pull_request '.state = "MERGED" | .reviews.nodes = [review("coderabbitai"; "APPROVED")]'
  given_checks "Build=pass"

  run_script 7 coderabbit
  assert_result 0 "reviewing"

  run_script 7 checks
  assert_result 0 "pass"

  run_script 7 answered
  assert_result 0 $'answered\ncoderabbit-threads=0 unanswered=0'

  run_script 7 approved
  assert_result 0 "approved"
}

test_ready_never_accepts_a_pull_request_that_is_closed() {
  given_pull_request '.state = "CLOSED"'
  given_checks "Build=pass"

  run_script 7 ready

  assert_result 1 "closed"
}

test_ready_reports_a_closed_pull_request_before_its_branch_and_checks() {
  given_pull_request '.state = "CLOSED" | .mergeStateStatus = "BEHIND"'
  given_checks "Markdown lint=fail"

  run_script 7 ready

  assert_result 1 "closed"
}

# A draft

test_ready_never_accepts_a_draft() {
  given_pull_request '.isDraft = true'
  given_checks "Build=pass"

  run_script 7 ready

  assert_result 1 "draft"
}

test_ready_reports_a_draft_before_its_branch_and_checks() {
  given_pull_request '.isDraft = true | .mergeStateStatus = "BEHIND"'
  given_checks "Markdown lint=fail"

  run_script 7 ready

  assert_result 1 "draft"
}

test_ready_reports_a_closed_draft_as_closed() {
  given_pull_request '.isDraft = true | .state = "CLOSED"'
  given_checks "Build=pass"

  run_script 7 ready

  assert_result 1 "closed"
}

test_ready_needs_no_lookup_of_the_checks_when_the_pull_request_cannot_be_ready() {
  given_pull_request '.state = "MERGED"'
  given_pull_request '.state = "CLOSED"'
  given_pull_request '.isDraft = true'
  given_a_failed_checks_lookup

  for word in merged closed draft; do
    run_script 7 ready

    assert_result 1 "$word"
    assert_waits ""
  done
}

test_checks_wait_for_the_checks_of_a_draft() {
  given_pull_request '.isDraft = true'
  given_checks "Build=pending"
  given_checks "Build=pass"

  run_script 7 checks

  assert_result 0 "pass"
  assert_waits "5"
}

# Polling

test_the_delay_doubles_up_to_60_seconds_and_ends_at_the_timeout() {
  given_checks "Build=pending"

  run_script 7 checks 200

  assert_result 2 "timeout"
  assert_waits "5 10 20 40 60 60 5"
}

test_a_timeout_with_a_leading_zero_is_a_decimal_number() {
  given_checks "Build=pending"

  run_script 7 checks 010

  assert_result 2 "timeout"
  assert_waits "5 5"
}

test_every_poll_prints_a_status_line() {
  given_checks "Build=pending"
  given_checks "Build=pending"
  given_checks "Build=pass"

  run_script 7 checks

  assert_error_output $'[0s] PR #7 checks: checks pending\n[5s] PR #7 checks: checks pending'
}

# Failed lookups

test_three_failed_lookups_in_a_row_are_an_error() {
  given_a_failed_checks_lookup

  run_script 7 checks

  assert_result 1 ""
  assert_error_output_contains "error: 3 lookups of PR #7 failed in a row"
  assert_waits "5 10"
}

test_a_successful_lookup_resets_the_count_of_failed_ones() {
  given_a_failed_checks_lookup
  given_a_failed_checks_lookup
  given_checks "Build=pending"
  given_a_failed_checks_lookup
  given_a_failed_checks_lookup
  given_checks "Build=pass"

  run_script 7 checks

  assert_result 0 "pass"
}

test_a_timeout_right_after_a_failed_lookup_is_an_error() {
  given_checks "Build=pending"
  given_a_failed_checks_lookup

  run_script 7 checks 5

  assert_result 1 ""
  assert_error_output_contains "error: the timeout elapsed and the last lookup of PR #7 had failed"
}

test_a_timeout_after_a_recovered_lookup_is_a_timeout() {
  given_a_failed_checks_lookup
  given_checks "Build=pending"

  run_script 7 checks 5

  assert_result 2 "timeout"
}

test_every_mode_that_reads_the_pull_request_stops_after_three_failed_lookups() {
  given_a_failed_pull_request_lookup
  given_checks "Build=pass"

  for mode in coderabbit answered approved ready; do
    run_script 7 "$mode"

    assert_result 1 ""
    assert_error_output_contains "error: 3 lookups of PR #7 failed in a row"
  done
}

test_ready_counts_a_failed_lookup_of_the_checks() {
  given_pull_request '.'
  given_a_failed_checks_lookup

  run_script 7 ready

  assert_result 1 ""
  assert_error_output_contains "error: 3 lookups of PR #7 failed in a row"
}

test_checks_count_a_failed_lookup_of_the_pull_request() {
  given_checks "Build=pending"
  given_a_failed_pull_request_lookup

  run_script 7 checks

  assert_result 1 ""
  assert_error_output_contains "error: 3 lookups of PR #7 failed in a row"
}

test_checks_need_no_lookup_of_the_pull_request_once_no_check_is_pending() {
  given_checks "Build=pass"
  given_a_failed_pull_request_lookup

  run_script 7 checks

  assert_result 0 "pass"
}

test_an_answer_without_a_known_state_is_a_failed_lookup() {
  given_pull_request '.state = null | .reviews.nodes = [review("coderabbitai"; "APPROVED")]'

  run_script 7 approved

  assert_result 1 ""
  assert_error_output_contains "error: 3 lookups of PR #7 failed in a row"
}

# Preparing what the fake gh answers. Each call adds one answer. The fake gives the answers in
# that order and then repeats the last one. A test that prepares no pull request gets an open one.

# $1 is a jq filter that changes an open pull request without comments, reviews or threads.
given_pull_request() {
  jq --null-input '
    def comment($login; $body): {author: {login: $login}, body: $body};
    def review($login; $state): {author: {login: $login}, body: "", state: $state};
    def notice($mark; $heading):
      "<!-- made-up marker -->\n<!-- another made-up marker -->\n\n> [!\($mark)]\n> ## \($heading)\n> \n> Made-up text.";
    def thread($opener; $last_commenter): {
      isResolved: false,
      opener: {nodes: [{author: {login: $opener}}]},
      latest: {nodes: [{
        author: {login: $last_commenter},
        reactions: {pageInfo: {hasNextPage: false}, nodes: []}
      }]}
    };
    def resolved: .isResolved = true;
    def with_reaction_by($login): .latest.nodes[0].reactions.nodes += [{user: {login: $login}}];
    def empty_list: {pageInfo: {hasNextPage: false}, nodes: []};
    {
      state: "OPEN",
      isDraft: false,
      reviewDecision: null,
      mergeStateStatus: "CLEAN",
      comments: empty_list,
      reviews: empty_list,
      reviewThreads: empty_list
    }
    | '"$1"'
    | {data: {repository: {pullRequest: .}}}' | add_answer pull-request
}

# $1 is the state. CodeRabbit has written nothing but an unanswered thread, and a check is pending.
given_a_pull_request_that_no_mode_accepts() {
  given_pull_request '.state = "'"$1"'"
    | .mergeStateStatus = "UNKNOWN"
    | .reviewThreads.nodes = [thread("coderabbitai"; "someone")]'
  given_checks "Build=pending"
}

# Each argument is the name of a check and its bucket, such as "Build=pass".
given_checks() {
  jq --null-input '[$ARGS.positional[] | split("=") | {name: .[0], bucket: .[1]}]' --args "$@" \
    | add_answer checks
}

given_no_checks() {
  echo "no-checks" | add_answer checks
}

given_a_failed_checks_lookup() {
  echo "failure" | add_answer checks
}

given_a_failed_pull_request_lookup() {
  echo "failure" | add_answer pull-request
}

given_an_unreachable_repository() {
  touch "$TEST_DIRECTORY/unreachable"
}

# Makes the first sleep last $1 seconds, however short the script asked for, so that a test gets
# close to a long timeout in one poll.
given_a_first_sleep_that_takes() {
  echo "$1" >"$TEST_DIRECTORY/first-sleep"
}

# Saves the answer on stdin as the next one of the kind in $1.
add_answer() {
  number=1
  while [ -e "$TEST_DIRECTORY/$1.$number" ]; do
    number=$((number + 1))
  done
  cat >"$TEST_DIRECTORY/$1.$number"
}

# Running the script

# Runs the script with the given arguments. Sets STATUS and OUTPUT.
run_script() {
  if [ ! -e "$TEST_DIRECTORY/pull-request.1" ]; then
    given_pull_request '.'
  fi
  : >"$TEST_DIRECTORY/waits"
  OUTPUT=$(PATH="$FAKES:$PATH" BASH_ENV="$FAKES/clock.sh" TEST_DIRECTORY="$TEST_DIRECTORY" \
    "$SCRIPT" "$@" 2>"$TEST_DIRECTORY/error-output")
  STATUS=$?
}

# Checking the result. A failed check ends the test.

# $1 is the expected exit code and $2 the expected output.
assert_result() {
  assert_equal "exit code" "$1" "$STATUS"
  assert_equal "output" "$2" "$OUTPUT"
}

assert_error_output() {
  assert_equal "error output" "$1" "$(cat "$TEST_DIRECTORY/error-output")"
}

assert_error_output_contains() {
  if ! grep -qF -- "$1" "$TEST_DIRECTORY/error-output"; then
    fail_test "error output that contains" "$1" "$(cat "$TEST_DIRECTORY/error-output")"
  fi
}

# $1 is the seconds of each sleep, separated by spaces.
assert_waits() {
  assert_equal "waits" "$1" "$(paste -s -d ' ' "$TEST_DIRECTORY/waits")"
}

assert_equal() {
  if [ "$2" != "$3" ]; then
    fail_test "$@"
  fi
}

fail_test() {
  printf '  expected %s: %s\n  actual: %s\n' "$1" "$2" "$3"
  exit 1
}

# The fakes

create_fakes() {
  mkdir "$FAKES"

  # Bash reads this file before it runs the script, because BASH_ENV names it. Unsetting SECONDS
  # turns it into an ordinary variable, which no longer counts real time.
  cat >"$FAKES/clock.sh" <<'CLOCK'
unset SECONDS
SECONDS=0
sleep() {
  echo "$1" >>"$TEST_DIRECTORY/waits"
  if [ -e "$TEST_DIRECTORY/first-sleep" ]; then
    SECONDS=$((SECONDS + $(cat "$TEST_DIRECTORY/first-sleep")))
    rm "$TEST_DIRECTORY/first-sleep"
  else
    SECONDS=$((SECONDS + $1))
  fi
}
CLOCK

  cat >"$FAKES/gh" <<'GH'
#!/bin/sh
# Answers the calls that wait-for-pr.sh makes, for pull request 7 of example-owner/example-repo.
# It refuses a call that does not ask for the main fields the script reads, because the prepared
# answers hold those fields either way.

refuse() {
  echo "fake gh: unexpected call" >&2
  exit 1
}

# Refuses the call unless the query asks for each argument in these words. Every run of white
# space in the query, line breaks included, counts as one space.
require_in_query() {
  for fragment in "$@"; do
    case $query in
      *"$fragment"*) ;;
      *) refuse ;;
    esac
  done
}

# Prints the next answer of the kind in $1, or the last one again when there is no next.
next_answer() {
  number=$(cat "$TEST_DIRECTORY/$1.given" 2>/dev/null || echo 0)
  if [ -e "$TEST_DIRECTORY/$1.$((number + 1))" ]; then
    number=$((number + 1))
    echo "$number" >"$TEST_DIRECTORY/$1.given"
  fi
  cat "$TEST_DIRECTORY/$1.$number"
}

call=$*
command="$1 $2"
number=$3

# The query is kept apart from the rest of the call, because the jq filter names the same fields.
jq_filter=
query=
while [ "$#" -gt 0 ]; do
  case $1 in
    --jq) jq_filter=$2 ;;
    query=*) query=$(printf '%s' "$1" | tr -s '[:space:]' ' ') ;;
  esac
  shift
done

case $command in
  "repo view")
    if [ -e "$TEST_DIRECTORY/unreachable" ]; then
      echo "not logged in" >&2
      exit 1
    fi
    echo '{"nameWithOwner": "example-owner/example-repo"}' | jq -r "$jq_filter"
    ;;
  "pr view")
    case $call in
      "pr view 7 --repo example-owner/example-repo "*) ;;
      *) refuse ;;
    esac
    ;;
  "pr checks")
    case $call in
      "pr checks 7 --repo example-owner/example-repo --json name,bucket "*) ;;
      *) refuse ;;
    esac
    answer=$(next_answer checks)
    case $answer in
      failure) echo "HTTP 502" >&2; exit 1 ;;
      no-checks) echo "no checks reported on the 'example' branch" >&2; exit 1 ;;
    esac
    echo "$answer" | jq -r "$jq_filter"
    # The real command documents exit code 8 for pending checks.
    case $answer in
      *'"pending"'*) exit 8 ;;
    esac
    ;;
  "api graphql")
    case $call in
      *" -f owner=example-owner -f repo=example-repo -F pr=7 "*) ;;
      *) refuse ;;
    esac
    require_in_query 'pullRequest(number:$pr){ state isDraft reviewDecision' mergeStateStatus isResolved 'author{login} body}' 'author{login} body state' \
      'opener:comments(first:1){nodes{author{login}' 'latest:comments(last:1){nodes{author{login}' \
      'nodes{user{login}}' 'comments(first:100){pageInfo{hasNextPage}' 'reviews(first:100){pageInfo{hasNextPage}' \
      'reviewThreads(first:100){ pageInfo{hasNextPage}' 'reactions(first:50){pageInfo{hasNextPage}'
    answer=$(next_answer pull-request)
    if [ "$answer" = "failure" ]; then
      echo "HTTP 502" >&2
      exit 1
    fi
    # printf, because the echo of some shells would turn the \n inside the JSON into a line break.
    printf '%s\n' "$answer" | jq -r "$jq_filter"
    ;;
  *) refuse ;;
esac
GH
  chmod +x "$FAKES/gh"
}

# Running the tests

run_all_tests() {
  passed=0
  failed=0
  for test in $(declare -F | awk '$3 ~ /^test_/ { print $3 }'); do
    TEST_DIRECTORY="$WORK_DIRECTORY/$test"
    mkdir "$TEST_DIRECTORY"
    if message=$("$test" 2>&1); then
      passed=$((passed + 1))
    else
      failed=$((failed + 1))
      printf 'FAILED %s\n%s\n' "$test" "$message"
    fi
  done
  echo "$passed passed, $failed failed"
  [ "$failed" -eq 0 ]
}

if ! command -v jq >/dev/null; then
  echo "error: the tests need jq" >&2
  exit 1
fi

WORK_DIRECTORY=$(mktemp -d) || exit 1
trap 'rm -rf "$WORK_DIRECTORY"' EXIT
FAKES="$WORK_DIRECTORY/fakes"
create_fakes

run_all_tests
