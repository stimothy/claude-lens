import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { LiveUpdates, News } from "../live-updates";
import { PageChannel } from "../sharing/page-channel";
import { runLater } from "../sharing/run-later";
import { SharedLiveUpdates, WAITS } from "../sharing/shared-live-updates";
import { SourceInMemory } from "../sharing/source-in-memory.test-helper";
import { useConnection } from "../use-connection";
import { BrowserLeaderLock } from "./browser-leader-lock";
import { BrowserPageChannel } from "./browser-page-channel";

// No leader is too slow for the first one, however busy the computer is.
const VERY_LONG_WAIT = 1_000_000;
const SHORT_WAIT = 50;

/** Two pages with the lock and the channel of the real browser. One has the stream, and the other one follows it. */
export const OneStream: StoryObj<typeof Pages> = { play: followTheLeader };

/** A leader that says nothing. The other page takes its place, and it waits behind that one from then on. */
export const SilentLeader: StoryObj<typeof Pages> = { play: takeOverFromSilentLeader };

/** A page that the user leaves while it waits for the lock. It does not lead later, but it does once it is back. */
export const PageThatWasLeft: StoryObj<typeof Pages> = { play: leaveWhileWaiting };

/** What stands for the open pages of one browser. */
interface PagesProps {
  pages: LiveUpdates[];
}

interface PageProps {
  page: LiveUpdates;
}

interface MadeUpPage {
  updates: SharedLiveUpdates;
  source: SourceInMemory;
  news: News[];
}

interface PageOptions {
  /** Whether the other pages hear nothing of this one. */
  isSilent?: boolean;
  /** How long the page waits for an answer of its leader. */
  waitForLeader?: number;
}

type OpenPage = (options?: PageOptions) => MadeUpPage;

export default { component: Pages } satisfies Meta<typeof Pages>;

function Pages({ pages }: PagesProps): React.ReactElement {
  return (
    <main>
      <h1>Pages of one browser</h1>
      <ol>
        {pages.map((page: LiveUpdates, index: number): React.ReactElement => (
          <Page key={index} page={page} />
        ))}
      </ol>
    </main>
  );
}

function Page({ page }: PageProps): React.ReactElement {
  return <li>{useConnection(page)}</li>;
}

async function followTheLeader({ canvas, mount }: StoryContext<PagesProps>): Promise<void> {
  const openPage: OpenPage = pagesOfOneBrowser();
  const leader: MadeUpPage = openPage();
  const follower: MadeUpPage = openPage();
  await mount(<Pages pages={[leader.updates, follower.updates]} />);
  leader.updates.start();
  await waitFor((): Promise<void> => expect(leader.source.listener).not.toBeNull());
  follower.updates.start();

  leader.source.listener?.onOpen();
  await waitFor((): Promise<void> =>
    expect(canvas.getAllByRole("listitem").map(({ textContent }: HTMLElement): string => textContent)).toEqual([
      "open",
      "open",
    ]),
  );
  leader.source.listener?.onEvent("sessions", '{"sessionIds":["a"]}');
  await waitFor((): Promise<void> => expect(follower.news.at(-1)).toEqual({ kind: "sessions", sessionIds: ["a"] }));
  await expect(follower.source.listener).toBeNull();
  leader.updates.leave();

  await waitFor((): Promise<void> => expect(follower.source.listener).not.toBeNull());
  await expect(leader.source.listener).toBeNull();
  follower.updates.leave();
}

async function takeOverFromSilentLeader({ mount }: StoryContext<PagesProps>): Promise<void> {
  const openPage: OpenPage = pagesOfOneBrowser();
  const silent: MadeUpPage = openPage({ isSilent: true });
  const page: MadeUpPage = openPage({ waitForLeader: SHORT_WAIT });
  await mount(<Pages pages={[silent.updates, page.updates]} />);
  silent.updates.start();
  await waitFor((): Promise<void> => expect(silent.source.listener).not.toBeNull());

  page.updates.start();
  await waitFor((): Promise<void> => expect(page.source.listener).not.toBeNull());
  await waitFor((): Promise<void> => expect(silent.source.listener).toBeNull());
  await expect(silent.news).toEqual([{ kind: "everything" }]);
  page.updates.leave();

  await waitFor((): Promise<void> => expect(silent.source.listener).not.toBeNull());
  silent.updates.leave();
}

async function leaveWhileWaiting({ mount }: StoryContext<PagesProps>): Promise<void> {
  const openPage: OpenPage = pagesOfOneBrowser();
  const leader: MadeUpPage = openPage();
  const left: MadeUpPage = openPage();
  const last: MadeUpPage = openPage();
  await mount(<Pages pages={[leader.updates, left.updates]} />);
  leader.updates.start();
  await waitFor((): Promise<void> => expect(leader.source.listener).not.toBeNull());
  left.updates.start();
  last.updates.start();

  left.updates.leave();
  leader.updates.leave();
  await waitFor((): Promise<void> => expect(last.source.listener).not.toBeNull());
  await expect(left.source.listener).toBeNull();
  left.updates.start();
  last.updates.leave();

  await waitFor((): Promise<void> => expect(left.source.listener).not.toBeNull());
  left.updates.leave();
}

// Every browser of a test has a name of its own, because the real one shares its locks among all stories that run.
function pagesOfOneBrowser(): OpenPage {
  const name = `claude-lens.story.${crypto.randomUUID()}`;

  return ({ isSilent = false, waitForLeader = VERY_LONG_WAIT }: PageOptions = {}): MadeUpPage => {
    const channel = new BrowserPageChannel(name);
    const source = new SourceInMemory();
    const news: News[] = [];
    const updates = new SharedLiveUpdates(
      {
        lock: new BrowserLeaderLock(name),
        channel: isSilent ? silenced(channel) : channel,
        source,
        runLater,
        isVisible: (): boolean => true,
      },
      { ...WAITS, answerOfTheLeader: waitForLeader },
    );
    updates.onNews((heard: News): void => void news.push(heard));

    return { updates, source, news };
  };
}

function silenced(channel: PageChannel): PageChannel {
  return {
    post: (): void => undefined,
    listen: (hear: (message: unknown) => void): void => channel.listen(hear),
  };
}
