import { useEffect, useState, type SubmitEvent } from "react";
import { Bell, LogOut, Mail, ArrowUpRight } from "lucide-react";
import { api, historyList, store, type Snapshot } from "./api";
import { money } from "./engine";
import { Choice } from "./Select";
type User = {
  email: string | null;
  local: boolean;
  reports: { id: string; date: string; savings: number; alerts: boolean }[];
};
function useAccount() {
  const [user, set] = useState<User>();
  const [error, fail] = useState("");
  const reload = () =>
    api<User>("account")
      .then(set)
      .catch((e) => fail(e.message));
  useEffect(() => {
    void reload();
  }, []);
  return { user, error, reload };
}
function Login({
  onSuccess,
  initialEmail = "",
}: {
  onSuccess: () => Promise<void>;
  initialEmail?: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [challenge, set] = useState<{ id: string; local: boolean }>();
  const [pending, wait] = useState(false);
  const [message, show] = useState("");
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    show("");
    try {
      if (!challenge) set(await api("login", { email: email.trim() }));
      else {
        await api("verify", { code, id: challenge.id });
        await onSuccess();
      }
    } catch (err) {
      show((err as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {!challenge ? (
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      ) : (
        <>
          <label>
            Code for {email}
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={6}
              required
              pattern="[0-9]{6}"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          {challenge.local && (
            <p className="fine">
              Local testing only.{" "}
              <a href="http://localhost:8025" target="_blank" rel="noreferrer">
                Open test inbox ↗
              </a>
            </p>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              set(undefined);
              setCode("");
              show("");
            }}
          >
            Use another email or resend
          </button>
        </>
      )}
      <button className="primary" disabled={pending}>
        <Mail />
        {pending
          ? "Please wait…"
          : challenge
            ? "Verify code"
            : "Continue with email"}
      </button>
      {!challenge && (
        <p className="fine">
          Sign in or create an account with a one-time code.
        </p>
      )}
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
    </form>
  );
}
function Preferences({
  data,
  user,
  reload,
}: {
  data: Snapshot;
  user: User;
  reload: () => Promise<void>;
}) {
  const saved = user.reports.find((r) => r.id === data.id);
  const [guestEmail, setGuestEmail] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [band, choose] = useState("");
  const [pending, wait] = useState(false);
  const [message, show] = useState("");
  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    const f = new FormData(e.currentTarget);
    try {
      const response = await api<{ sent: boolean; local: boolean }>(
        user.email ? "save" : "email-report",
        {
          id: data.id,
          company: f.get("company"),
          role: f.get("role"),
          band,
          call: f.has("call"),
          ...(user.email
            ? { alerts: f.has("alerts"), emailCopy: true }
            : { email: guestEmail.trim() }),
        },
      );
      show(
        !response.sent
          ? "Email delivery failed. Use Copy link above or try again later."
          : response.local
            ? "Report saved and delivered to the local test inbox."
            : "Report saved and email queued.",
      );
      if (user.email) await reload();
    } catch (err) {
      show((err as Error).message);
    } finally {
      wait(false);
    }
  }
  if (!user.email && signIn)
    return (
      <>
        <Login initialEmail={guestEmail} onSuccess={reload} />
        <button onClick={() => setSignIn(false)}>Back to guest email</button>
      </>
    );
  return (
    <form onSubmit={submit}>
      {user.email ? (
        <p className="fine">{user.email}</p>
      ) : (
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            placeholder="you@company.com"
            value={guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
          />
        </label>
      )}
      <details>
        <summary>Company details (optional)</summary>
        <label>
          Company
          <input name="company" autoComplete="organization" maxLength={100} />
        </label>
        <label>
          Role
          <input name="role" autoComplete="organization-title" maxLength={80} />
        </label>
        <label>
          Monthly LLM spend
          <Choice
            label="Monthly LLM spend"
            placeholder="Select a range"
            options={["Under $1k", "$1k–10k", "$10k–100k", "$100k+"]}
            value={band}
            onChange={choose}
          />
        </label>
      </details>
      {data.snapshot.savings > 1000 && !data.booking && (
        <label className="check">
          <input type="checkbox" name="call" />
          Request a call from Meterline
        </label>
      )}
      {user.email && (
        <label className="check">
          <input
            name="alerts"
            type="checkbox"
            defaultChecked={!!saved?.alerts}
          />
          Email me when prices drop or savings change
        </label>
      )}
      <button className="primary" disabled={pending}>
        <Mail />
        {pending
          ? "Saving…"
          : !user.email
            ? "Email report"
            : saved
              ? "Update and email report"
              : "Save and email report"}
      </button>
      {message && <p role="status">{message}</p>}
      {!user.email && (
        <>
          <p className="fine">No account needed for a one-time copy.</p>
          <button
            type="button"
            disabled={pending}
            className="outline"
            onClick={() => setSignIn(true)}
          >
            <Bell /> Sign in for price alerts
          </button>
        </>
      )}
    </form>
  );
}
export function Contact({ data }: { data: Snapshot }) {
  const { user, error, reload } = useAccount();
  const high = data.snapshot.savings > 1000;
  return (
    <section className="panel padded">
      <h2>
        {high
          ? "Talk to Meterline"
          : user?.reports.some((r) => r.id === data.id)
            ? "Report saved"
            : "Save your report"}
      </h2>
      {high && data.booking && (
        <a
          target="_blank"
          rel="noreferrer"
          className="outline"
          href={data.booking}
        >
          Book a call <ArrowUpRight />
        </a>
      )}
      {data.snapshot.savings < 50 && (
        <p className="fine">
          Potential savings are under $50 per month. Switching may cost more
          than it saves. Get an alert if prices drop for your models.
        </p>
      )}
      {error || !user ? (
        <p>{error || "Loading…"}</p>
      ) : (
        <Preferences data={data} user={user} reload={reload} />
      )}
    </section>
  );
}
export function Saved() {
  const { user, error, reload } = useAccount();
  const [items, set] = useState(historyList);
  const [message, show] = useState("");
  async function toggle(id: string, alerts: boolean) {
    try {
      await api("save", { id, alerts });
      await reload();
      show(alerts ? "Price alerts enabled." : "Price alerts disabled.");
    } catch (e) {
      show((e as Error).message);
    }
  }
  const local = items.filter((i) => !user?.reports.some((r) => r.id === i.id));
  return (
    <>
      <div className="intro">
        <h1>Saved reports</h1>
        {user?.email && (
          <button
            className="outline"
            onClick={async () => {
              await api("logout", {});
              location.reload();
            }}
          >
            <LogOut />
            Sign out
          </button>
        )}
      </div>
      <div className="dashboard">
        <div className="stack">
          {user?.email && (
            <section className="panel padded">
              <h2>{user.email}</h2>
              {user.reports.map((r) => (
                <div key={r.id} className="option">
                  <a href={"/r/" + r.id}>
                    {new Date(r.date).toLocaleDateString()} · {money(r.savings)}
                    /mo <ArrowUpRight size={15} />
                  </a>
                  <button
                    aria-pressed={r.alerts}
                    onClick={() => toggle(r.id, !r.alerts)}
                  >
                    <Bell />
                    {r.alerts ? "Alerts on" : "Alerts off"}
                  </button>
                </div>
              ))}
              {!user.reports.length && (
                <p>Save a report to see it on any device.</p>
              )}
              {message && <p role="status">{message}</p>}
            </section>
          )}
          <section className="panel padded">
            <div className="row">
              <h2>On this device</h2>
              {!!items.length && (
                <button
                  onClick={() => {
                    store("reports", []);
                    set([]);
                  }}
                >
                  Clear history
                </button>
              )}
            </div>
            {local.length ? (
              local.map((r) => (
                <a key={r.id} className="option" href={"/r/" + r.id}>
                  {r.date} · {money(r.savings)}/mo in potential savings{" "}
                  <ArrowUpRight />
                </a>
              ))
            ) : (
              <a className="outline" href="/">
                Open optimizer
              </a>
            )}
          </section>
        </div>
        {user && !user.email && (
          <section className="panel padded">
            <details>
              <summary>Sign in to access saved reports</summary>
              <Login onSuccess={reload} />
            </details>
          </section>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}
