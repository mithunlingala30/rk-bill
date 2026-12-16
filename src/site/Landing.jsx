import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import Lenis from 'lenis';
import { ArrowRight, FileSpreadsheet, FileText, Layers, ShieldCheck, Smartphone, Cloud, Receipt, Scale, Settings, Wheat, ChevronDown } from 'lucide-react';
import Particles from './Particles';
import OilDrop from './OilDrop';
import { useStore } from '../store/StoreProvider';

const EASE = [0.16, 1, 0.3, 1];

/* ---------- small helpers ---------- */
function Count({ to, decimals = 0, prefix = '', suffix = '', duration = 1.4 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: false, margin: '-10% 0px' });
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { setV(to); return undefined; }
    if (!inView) return undefined;
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / (duration * 1000));
      setV(to * (1 - (1 - p) ** 4));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration, reduce]);
  return <span ref={ref}>{prefix}{new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v)}{suffix}</span>;
}

function Reveal({ children, delay = 0, y = 36, className = '', as = 'div' }) {
  const Tag = motion[as];
  return (
    <Tag className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.9, ease: EASE, delay }}>
      {children}
    </Tag>
  );
}

function Words({ text, className, delay = 0, em }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span className="mask" key={`${w}${i}`} aria-hidden="true">
          <motion.span className={em?.includes(w.replace(/[.,]/g, '')) ? 'em' : ''} initial={{ y: '112%' }} animate={{ y: 0 }}
            transition={{ duration: 1.1, ease: EASE, delay: delay + i * 0.08 }}>{w}&nbsp;</motion.span>
        </span>
      ))}
    </span>
  );
}

/* ---------- hero bottle ---------- */
function HeroBottle() {
  const body = 'M84 32 L84 92 C84 122 36 132 36 172 L36 360 C36 378 48 390 66 390 L134 390 C152 390 164 378 164 360 L164 172 C164 132 116 122 116 92 L116 32 Z';
  return (
    <svg className="hero-bottle" viewBox="0 0 200 410" role="img" aria-label="A bottle filling with golden oil">
      <defs>
        <clipPath id="bclip"><path d={body} /></clipPath>
        <linearGradient id="oilg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd35e" /><stop offset=".55" stopColor="#e3a31c" /><stop offset="1" stopColor="#a86a07" />
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".25" stopColor="#fff" stopOpacity=".04" />
          <stop offset=".8" stopColor="#fff" stopOpacity=".02" /><stop offset="1" stopColor="#fff" stopOpacity=".22" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="398" rx="84" ry="9" fill="#000" opacity=".35" className="b-shadow" />
      <path d={body} fill="rgba(255,255,255,.05)" />
      <g clipPath="url(#bclip)">
        <g className="oil-level">
          <path className="wave" d="M-200 14 q50 -14 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 V420 H-200 Z" fill="url(#oilg)" />
          <circle className="bub b1" cx="70" cy="320" r="3" /><circle className="bub b2" cx="120" cy="340" r="2.2" />
          <circle className="bub b3" cx="96" cy="300" r="1.8" /><circle className="bub b4" cx="140" cy="330" r="2.6" />
        </g>
        <rect x="36" y="196" width="128" height="124" rx="10" fill="#fbf6e9" opacity=".96" />
        <image href="/rk_logo.png" x="52" y="204" width="96" height="55" />
        <text x="100" y="282" textAnchor="middle" fontFamily="Bricolage Grotesque Variable, serif" fontWeight="700" fontSize="12" fill="#17382b">GROUNDNUT OIL</text>
        <text x="100" y="298" textAnchor="middle" fontFamily="Figtree Variable, sans-serif" fontSize="8.5" letterSpacing="2" fill="#8a6a1b">COLD PRESSED · 1 L</text>
      </g>
      <path d={body} fill="url(#glass)" stroke="rgba(255,255,255,.42)" strokeWidth="1.4" />
      <path d="M48 176 L48 350" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" fill="none" />
      <rect x="78" y="6" width="44" height="28" rx="7" fill="#17382b" /><rect x="78" y="6" width="44" height="7" rx="3.5" fill="#24523f" />
      <path d="M86 16 V32 M94 16 V32 M102 16 V32 M110 16 V32" stroke="#0e281d" strokeWidth="1.5" />
    </svg>
  );
}

/* ---------- header ---------- */
function Header({ onGo }) {
  const [scrolled, setScrolled] = useState(false);
  const { session } = useStore();
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 40);
    h();
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  return (
    <header className={`site-head ${scrolled ? 'scrolled' : ''}`}>
      <div className="site-head-in">
        <Link to="/" className="brand"><img src="/rk_logo.png" alt="" /><b>Raadha Krishna <span>Oil Mill</span></b></Link>
        <nav aria-label="Main">
          <button onClick={() => onGo('#journey')}>How it works</button>
          <button onClick={() => onGo('#features')}>Features</button>
        </nav>
        <Link to={session ? '/app' : '/login'} className="btn gold sm-pill">{session ? 'Open the app' : 'Sign in'} <ArrowRight size={15} /></Link>
      </div>
    </header>
  );
}

/* ---------- hero ---------- */
function Hero({ onGo }) {
  const { session } = useStore();
  const reduce = useReducedMotion();
  const mx = useMotionValue(0); const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 50, damping: 18 }); const sy = useSpring(my, { stiffness: 50, damping: 18 });
  const bx = useTransform(sx, [-0.5, 0.5], [-22, 22]); const by = useTransform(sy, [-0.5, 0.5], [-14, 14]);
  const gx = useTransform(sx, [-0.5, 0.5], [26, -26]); const gy = useTransform(sy, [-0.5, 0.5], [18, -18]);
  const { scrollY } = useScroll();
  const lift = useTransform(scrollY, [0, 700], [0, 120]);
  const fade = useTransform(scrollY, [0, 520], [1, 0]);
  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5);
  };
  return (
    <section className="hero" onPointerMove={onMove}>
      <div className="hero-bg" />
      <motion.div className="rays" style={{ x: gx, y: gy }} />
      <Particles count={70} />
      <div className="grain" />
      <motion.div className="hero-in" style={{ y: lift, opacity: fade }}>
        <div className="hero-copy">
          <motion.p className="eyebrow" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}>
            <i /> Raadha Krishna Oil Mill
          </motion.p>
          <h1>
            <Words text="From seed to bottle," delay={0.25} />
            <br />
            <Words text="every drop counted." delay={0.65} em={['every', 'drop', 'counted']} />
          </h1>
          <motion.p className="lede" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE, delay: 1.25 }}>
            Follow your raw material through grinding and bottling, then bill your customers, all in one calm place.
            Download every figure and every invoice as Excel or PDF.
          </motion.p>
          <motion.div className="hero-cta" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE, delay: 1.45 }}>
            <Link to={session ? '/app' : '/login'} className="btn gold lg">{session ? 'Open the app' : 'Sign in to your mill'} <ArrowRight size={18} /></Link>
            <button className="btn ghost-light lg" onClick={() => onGo('#journey')}>See how it works</button>
          </motion.div>
        </div>
        <motion.div className="hero-visual" style={{ x: bx, y: by }} initial={{ opacity: 0, scale: 0.9, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1.6, ease: EASE, delay: 0.4 }}>
          <div className="bottle-glow" />
          <div className="float"><HeroBottle /></div>
        </motion.div>
      </motion.div>
      <button className="scroll-cue" onClick={() => onGo('#journey')} aria-label="Scroll down"><span>Scroll</span><ChevronDown size={18} /></button>
    </section>
  );
}

function Marquee() {
  const items = ['Groundnut oil', 'Sesame oil', 'Coconut oil', 'Sunflower oil', '500 ml', '1 L', '2 L', '3 L', '5 L', '15 L', 'Excel', 'PDF', 'Invoices'];
  const row = items.map((t, i) => <span key={i}>{t}<i>✦</i></span>);
  return (
    <div className="marquee" aria-hidden="true">
      <div className="track"><div>{row}</div><div>{row}</div></div>
    </div>
  );
}

/* ---------- journey (scroll storytelling) ---------- */
const JOURNEY = [
  { title: 'Receive raw material', text: 'Log every delivery of groundnut, sesame, coconut and sunflower. See what has come in, and what is still waiting to be ground.' },
  { title: 'Grind into oil and cake', text: 'Enter what went into the press and what came out. Oil per 100 kg is worked out for you, batch by batch.' },
  { title: 'Fill bottles of every size', text: 'Turn the oil in your tank into 500 ml, 1 L, 2 L, 3 L, 5 L and 15 L bottles. The tank and the bottle stock always stay in step.' },
  { title: 'Bill and download', text: 'Sell from finished stock with cash, UPI or credit. Every invoice downloads as a PDF or an Excel bill.' },
];

const BOTTLE_SIZES = [['500 ml', 600, 52], ['1 L', 870, 68], ['2 L', 120, 82], ['3 L', 40, 92], ['5 L', 110, 108], ['15 L', 12, 132]];

function JourneyVisual({ step }) {
  const mats = [['Groundnut', 5500, '#e3a31c'], ['Sesame', 1000, '#b98a43'], ['Coconut', 1500, '#58a58c'], ['Sunflower', 1200, '#e6c93c']];
  return (
    <AnimatePresence mode="wait">
      <motion.div key={step} className="jv" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.55, ease: EASE }}>
        {step === 0 && (
          <>
            <p className="jv-k">Raw material received</p>
            <p className="jv-big"><Count to={9200} /> <small>kg</small></p>
            {mats.map(([n, v, c], i) => (
              <div className="jv-row" key={n}>
                <span>{n}</span>
                <div className="jv-bar"><motion.i style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${(v / 5500) * 100}%` }} transition={{ duration: 1.1, ease: EASE, delay: 0.15 + i * 0.1 }} /></div>
                <b>{v.toLocaleString('en-IN')} kg</b>
              </div>
            ))}
          </>
        )}
        {step === 1 && (
          <div className="jv-press">
            <div className="jv-in"><p className="jv-k">Ground</p><p className="jv-mid"><Count to={6500} /> <small>kg</small></p></div>
            <div className="jv-cog"><Settings size={92} strokeWidth={1.2} /></div>
            <div className="jv-outs">
              <div className="out oil"><i /><div><p className="jv-k">Oil</p><p className="jv-mid"><Count to={2700} /> <small>L</small></p></div></div>
              <div className="out cake"><i /><div><p className="jv-k">Cake</p><p className="jv-mid"><Count to={3550} /> <small>kg</small></p></div></div>
              <p className="jv-note"><Count to={41.5} decimals={1} /> L of oil per 100 kg ground</p>
            </div>
          </div>
        )}
        {step === 2 && (
          <>
            <p className="jv-k">Bottles filled, by size</p>
            <div className="jv-bottles">
              {BOTTLE_SIZES.map(([label, n, h], i) => (
                <motion.div key={label} initial={{ opacity: 0, y: 34 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 + i * 0.09 }}>
                  <svg viewBox="0 0 40 140" style={{ height: h + 14 }} aria-hidden="true">
                    <path d={`M15 ${140 - h} h10 v8 c0 6 10 8 10 20 V${134} c0 3 -3 6 -6 6 H11 c-3 0 -6 -3 -6 -6 V${168 - h} c0 -12 10 -14 10 -20 Z`} fill="url(#jb)" />
                    <defs><linearGradient id="jb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd35e" /><stop offset="1" stopColor="#b8780a" /></linearGradient></defs>
                  </svg>
                  <b><Count to={n} /></b><span>{label}</span>
                </motion.div>
              ))}
            </div>
          </>
        )}
        {step === 3 && (
          <div className="jv-inv">
            <div className="jv-inv-h"><b>Invoice RK1005</b><motion.span className="stamp" initial={{ scale: 2.4, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: -6 }} transition={{ delay: 1.4, duration: 0.5, ease: EASE }}>PAID</motion.span></div>
            {[['Groundnut oil 1 L', '30 × ₹310', '₹9,300'], ['Discount', '', '− ₹100']].map(([a, b, c], i) => (
              <motion.div className="jv-line" key={a} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.25, duration: 0.6, ease: EASE }}>
                <span>{a}</span><span>{b}</span><b>{c}</b>
              </motion.div>
            ))}
            <div className="jv-total"><span>Total</span><b><Count to={9200} prefix="₹" /></b></div>
            <div className="jv-dl"><span><FileText size={15} /> PDF</span><span><FileSpreadsheet size={15} /> Excel</span></div>
          </div>
        )}
        <p className="jv-eg">Example figures</p>
      </motion.div>
    </AnimatePresence>
  );
}

function Journey() {
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <section className="journey" id="journey">
      <div className="journey-in">
        <div className="journey-steps">
          <Reveal><p className="kicker">How it works</p><h2>One flow, <em>four steps</em>, no guesswork.</h2></Reveal>
          {JOURNEY.map((s, i) => (
            <div key={s.title} data-i={i} ref={(el) => { refs.current[i] = el; }} className={`jstep ${active === i ? 'on' : ''}`}>
              <span className="jn">{i + 1}</span>
              <div><h3>{s.title}</h3><p>{s.text}</p></div>
              <div className="jv-inline"><JourneyVisual step={i} /></div>
            </div>
          ))}
        </div>
        <div className="journey-visual"><div className="jv-card"><JourneyVisual step={active} /></div></div>
      </div>
    </section>
  );
}

/* ---------- features ---------- */
const FEATURES = [
  [Scale, 'Stock that always adds up', 'Every figure is worked out from your records, and the database refuses any change that would push stock below zero.'],
  [FileSpreadsheet, 'Excel and PDF everywhere', 'Each screen exports its own table. One tap gives a full workbook or report of the whole mill.'],
  [Receipt, 'Invoices that look right', 'Letterhead, GST, discount, amount in words and a signature line, ready to print or share.'],
  [ShieldCheck, 'Admin and staff access', 'Staff can bill but cannot change production records. New accounts wait for your approval.'],
  [Cloud, 'The same data on every device', 'Sign in from the shop computer or your phone and see the same live numbers.'],
  [Smartphone, 'Made for the shop floor', 'Large buttons and clear numbers that work on a phone, a tablet or a desktop.'],
];
function Feature({ icon: Icon, title, text, i }) {
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Reveal delay={(i % 3) * 0.08} className="feat" >
      <div className="feat-in" onPointerMove={onMove}>
        <span className="feat-ic"><Icon size={22} /></span>
        <h3>{title}</h3><p>{text}</p>
      </div>
    </Reveal>
  );
}
function Features() {
  return (
    <section className="features" id="features">
      <div className="wrap">
        <Reveal><p className="kicker">Built for the mill</p><h2>Everything the counter, the press and the tank need.</h2></Reveal>
        <div className="feat-grid">{FEATURES.map(([Icon, t, d], i) => <Feature key={t} icon={Icon} title={t} text={d} i={i} />)}</div>
      </div>
    </section>
  );
}

/* ---------- closing call to action ---------- */
function Closing() {
  const { session } = useStore();
  return (
    <section className="closing">
      <div className="hero-bg" /><div className="rays dim" /><Particles count={40} /><div className="grain" />
      <div className="closing-in">
        <Reveal className="closing-drop"><OilDrop /></Reveal>
        <Reveal delay={0.1}><h2>Ready to see every drop?</h2></Reveal>
        <Reveal delay={0.2}><p>Create your account, add your first delivery, and watch the numbers follow your oil all the way to the invoice.</p></Reveal>
        <Reveal delay={0.3}><Link to={session ? '/app' : '/login'} className="btn gold lg">{session ? 'Open the app' : 'Get started'} <ArrowRight size={18} /></Link></Reveal>
      </div>
    </section>
  );
}

export default function Landing() {
  const lenis = useRef(null);
  useEffect(() => {
    document.title = 'Raadha Krishna Oil Mill · Production and billing';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const l = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
    lenis.current = l;
    let raf;
    const loop = (t) => { l.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); l.destroy(); lenis.current = null; };
  }, []);
  const go = (hash) => {
    const el = document.querySelector(hash);
    if (!el) return;
    if (lenis.current) lenis.current.scrollTo(el, { offset: -40, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth' });
  };
  return (
    <div className="site">
      <Header onGo={go} />
      <Hero onGo={go} />
      <Marquee />
      <Journey />
      <Features />
      <Closing />
      <footer className="site-foot">
        <img src="/rk_logo.png" alt="" /><span>Raadha Krishna Oil Mill</span>
        <Link to="/login">Sign in</Link>
      </footer>
    </div>
  );
}
