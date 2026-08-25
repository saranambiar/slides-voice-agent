type Props = {
  onStart: () => void;
};

const SMOKE = [
  { left: "8%", top: "62%", size: 180, delay: "-4s", duration: "22s" },
  { left: "28%", top: "78%", size: 140, delay: "-12s", duration: "18s" },
  { left: "52%", top: "70%", size: 220, delay: "-7s", duration: "26s" },
  { left: "74%", top: "58%", size: 160, delay: "-16s", duration: "20s" },
  { left: "88%", top: "76%", size: 200, delay: "-2s", duration: "24s" },
];

export function Landing({ onStart }: Props) {
  return (
    <div className="landing">
      <div className="landing-smoke" aria-hidden="true">
        {SMOKE.map((particle) => (
          <span
            key={`${particle.left}-${particle.top}`}
            className="landing-smoke-particle"
            style={{
              left: particle.left,
              top: particle.top,
              width: particle.size,
              height: particle.size,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
            }}
          />
        ))}
      </div>

      <header className="landing-header">
        <p className="landing-wordmark" data-font-role="headline">
          Mafia Court
        </p>
      </header>

      <main className="landing-main">
        <img
          className="landing-figure landing-figure-left"
          src="/landing/mafia-boss.png"
          alt=""
        />

        <div className="landing-copy">
          <p className="landing-kicker">Mafia Court</p>
          <h1 className="landing-headline">The rules your friends keep making up</h1>
          <p className="landing-sub">
            A short presentation on how Mafia actually works. Review it now so nobody “remembers” a
            different version after the vote.
          </p>
          <div className="landing-rule" />
          <p className="landing-body">
            Ask our agent anything. Interrupt it. It will jump to the relevant slide.
          </p>
          <p className="landing-aside">
            FYI: you can edit the house rules on the last slide. All is fair in Mafia.
          </p>
          <button className="landing-start" type="button" onClick={onStart}>
            Start
          </button>
        </div>

        <img
          className="landing-figure landing-figure-right"
          src="/landing/detective.png"
          alt=""
        />
      </main>

      <div className="landing-vignette" aria-hidden="true" />
    </div>
  );
}
