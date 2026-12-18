# Sri Madhav Gannina — Portfolio

A cinematic, dark-editorial developer portfolio for **Sri Madhav Gannina**, an AI & Data Science engineer.
Built with React, Vite and GSAP, with a GPU-rendered particle portrait as the centrepiece.

> **Theme:** dark futuristic minimalism × cinematic typography × experimental motion.
> Deep black `#050505`, metallic silver type, a single crimson accent, film grain and pixel details.

---

## Highlights

- **Glitch intro** — a white dot ignites, the name flashes through words over TV static, then the shutters split open.
- **Dot-matrix portrait** — the hero photo is converted into ~50k stippled particles and rendered with WebGL:
  - background is removed automatically (flood-fill) and the photo is sharpened before dithering,
  - particles assemble from static, scatter away from the cursor, shimmer under a scan line and dissolve into dust as you scroll.
- **Cinematic typography** — oversized uppercase headlines, outlined / silver-to-crimson lettering, staggered character reveals.
- **Scroll storytelling (GSAP + ScrollTrigger)** — parallax layers, word-by-word text lighting, count-up stats, letterbox image reveals, a pinned horizontal "Beyond Code" scene.
- **Skills as kinetic tickers** — compact marquee rows that accelerate with scroll velocity.
- **Interaction details** — custom cursor with contextual labels, magnetic buttons, pixel-art arrows and icons, per-letter hover rolls.
- **Responsive & accessible** — phone-first layouts, full-screen mobile menu, `prefers-reduced-motion` support (animations are skipped and the final state is shown).

## Sections

| # | Section | What's inside |
|---|---------|---------------|
| – | Hero | Name, role, summary, tags, résumé and contact buttons |
| 01 | About | Profile statement, stats (CGPA, projects, certifications), interests |
| 02 | Experience | RamTech Solutions internship, Smart Indian Hackathon |
| 03 | Skills | Languages, web development, data science, tools, concepts |
| 04 | Projects | Three projects with live demo / source links where available |
| 05 | Education | B.Tech (AI & Data Science), Intermediate |
| 06 | Credentials | Certificates from HP, Deloitte, Infosys, Oracle, AWS, Cisco |
| 07 | Beyond Code | Leadership, events, social internship, gaming & competitive programming |
| 08 | Contact | Email and LinkedIn |

## Tech stack

- [React 19](https://react.dev) + [Vite](https://vite.dev)
- [GSAP](https://gsap.com) with ScrollTrigger and `@gsap/react`
- WebGL (raw, no library) for the particle portrait
- Canvas 2D for the background dust and the intro static
- Plain CSS (custom properties, no framework)
- [Lucide](https://lucide.dev) icons, Google Fonts: *Anton*, *Space Grotesk*, *Silkscreen*

## Getting started

```bash
# install dependencies
npm install

# start the dev server
npm run dev

# lint
npm run lint

# production build (output in /dist)
npm run build

# preview the production build
npm run preview
```

Requires Node.js 18+.

## Project structure

```
public/                 résumé and certificate PDFs, favicon
src/
├─ assets/              hero photo
├─ components/
│  ├─ Loader.jsx        glitch intro + static
│  ├─ Hero.jsx          title layers, parallax, intro timeline
│  ├─ DotPortrait.jsx   WebGL particle portrait (sampling, dithering, shaders)
│  ├─ Animations.jsx    global data-attribute driven scroll animations
│  ├─ Particles.jsx     background dust field
│  ├─ Cursor.jsx        custom cursor
│  └─ …                 About, Experience, Skills, Projects, Education,
│                       Credentials, Activities, Contact, Header, Marquee
├─ lib/
│  ├─ gsap.js           GSAP plugin registration + media queries
│  └─ fx.jsx            Split text, Ticker, Magnetic, PixelArrow, SectionHead
├─ index.css            theme and layout
└─ main.jsx
```

## Customising

- **Content** lives in each section component (arrays at the top of the file): projects in `Projects.jsx`, certificates in `Credentials.jsx`, experience in `Experience.jsx`, and so on.
- **Portrait:** replace `src/assets/hero.png` with a 3:4 photo that has a fairly plain background; the dot portrait regenerates automatically. Tune density with `COLS` in `DotPortrait.jsx`.
- **Accent colour:** change `--red` in `src/index.css` (the particle shader's ember colour is in `DotPortrait.jsx`).
- **Animations:** add `data-reveal`, `data-line`, `data-count` or the `<Split />` component to any element to get the matching scroll animation.

## Admin area — MediaBridge (password protected)

The **Admin** button in the header opens `#/admin`, a code-locked area that contains **MediaBridge**: QR-paired,
device-to-device file transfer (photos, videos, folders) over WebRTC. Files never touch a server.

- **Lock:** a 4-digit code (entered on a PIN pad) is checked on the server by the Vercel functions in `api/` (`admin-login`, `admin-verify`).
  It lives only in environment variables, never in the site code; wrong guesses are slowed and rate-limited, and a
  successful login returns a signed token valid for 12 hours (kept in `sessionStorage`).
- **Signaling without a server:** Vercel cannot host a Socket.IO server, so devices find each other through the free
  PeerJS broker. The device that creates a session acts as the room host (up to 4 devices, 35-minute sessions); see
  `src/admin/mediabridge/services/peerSignaling.ts`.
- **Received files:** nothing downloads automatically. Files wait in a "Received files" list with previews, where you
  select what to save one by one or as a single ZIP. They are held in the browser until saved, so leaving or reloading
  the page discards unsaved ones (you are warned first).
- **Code splitting:** the whole admin area is a lazy chunk, so normal visitors never download it.
- **Invite links:** the QR / link looks like `https://your-site/?join=CODE#/admin`; the second device logs in with the
  same password and joins automatically.

Set these in Vercel → Project → Settings → Environment Variables (see `.env.example`), then redeploy:

| Variable | Purpose |
|----------|---------|
| `ADMIN_PASSWORD` | the 4-digit code you enter on the Admin page (**required**) |
| `ADMIN_SECRET` | any long random string used to sign login tokens (recommended) |

### Connecting devices on different networks (TURN relay)

On the same Wi-Fi devices connect directly. Far apart (mobile data, another city), carriers usually block the direct
path, so a TURN relay is required, both for joining and for the transfer. Get a free key at
[metered.ca](https://dashboard.metered.ca/signup?tool=turnserver) (20 GB/month) and add `METERED_DOMAIN` and
`METERED_API_KEY` in Vercel, then redeploy. Cloudflare TURN or any other TURN server also works (see `.env.example`).
Credentials are served by `api/turn.js` to logged-in admins only. Relayed transfers count against the free quota.

Locally, copy `.env.example` to `.env.local` — `npm run dev` serves the same `/api` functions.

## Admin area — PDF Tool

After unlocking, the admin chooses **MediaBridge** or **PDF Tool** (`#/admin/pdf`). All PDF work happens in the browser;
files are never uploaded. Merge, split, organize, compress, repair, OCR, convert to and from PDF, rotate, number,
watermark, crop, edit, forms, unlock, protect, sign, redact, compare, summarize, translate and Markdown export.

Limits: Office conversions keep text and pictures, not exact layout; compression above "Less" turns pages into images;
PDF/A is not offered; translation needs desktop Chrome or Edge; OCR downloads its language data on first use.
Code lives in `src/admin/pdftool/`.


## Contact form (inbox delivery)

The connect page (`#/contact`) sends name, email and reason straight to the owner's inbox without a server:

1. **Web3Forms** is used when `VITE_WEB3FORMS_KEY` is set (recommended). Get a free access key at [web3forms.com](https://web3forms.com) by entering your email, then add it as an environment variable (`.env.local` locally, or Project → Settings → Environment Variables on Vercel) and redeploy.
2. **FormSubmit** is the keyless fallback (the first submission triggers a one-time activation email).
3. If both are unreachable, the visitor's text is kept and a "Send with my email app" link opens a pre-filled email instead.

## Performance & accessibility notes

- Portrait particles are animated entirely in the vertex shader — no per-frame CPU work per particle.
- The background canvases pause while off-screen or when the tab is hidden.
- Heavy pinned scenes are desktop-only; phones get lighter, swipeable layouts with fewer particles.
- With `prefers-reduced-motion: reduce`, the intro, scroll animations and cursor effects are disabled and content is shown in its final state.

## License

Personal portfolio — all rights reserved. Please don't reuse the photo, résumé or personal content.
