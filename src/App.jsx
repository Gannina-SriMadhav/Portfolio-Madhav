import { Suspense, lazy, useEffect, useState } from 'react';
import { ScrollTrigger } from './lib/gsap';
import Animations from './components/Animations';
import Cursor from './components/Cursor';
import Loader from './components/Loader';
import Particles from './components/Particles';
import Header from './components/Header';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import About from './components/About';
import Experience from './components/Experience';
import Skills from './components/Skills';
import Projects from './components/Projects';
import Education from './components/Education';
import Credentials from './components/Credentials';
import Activities from './components/Activities';
import Contact from './components/Contact';
import ContactPage from './components/ContactPage';

// The admin area (MediaBridge + its dependencies) is split into its own chunk and only loaded on demand.
const AdminPage = lazy(() => import('./admin/AdminPage'));

/** Tiny hash router: `#/contact` = connect page, `#/admin` (or a MediaBridge `?join=` link) = admin area, else the portfolio. */
const routeFromHash = () => {
  const { hash, search } = window.location;
  if (hash.startsWith('#/admin') || (new URLSearchParams(search).has('join') && !hash.startsWith('#/contact'))) return 'admin';
  return hash.startsWith('#/contact') ? 'contact' : 'home';
};

function App() {
  const [route, setRoute] = useState(routeFromHash);
  const [bootRoute] = useState(routeFromHash);
  const [ready, setReady] = useState(bootRoute !== 'home'); // the intro only plays when landing on the home page

  useEffect(() => {
    const onHash = () => {
      const next = routeFromHash();
      setRoute((prev) => {
        if (prev !== next) {
          window.scrollTo(0, 0);
          setTimeout(() => ScrollTrigger.refresh(), 80);
        }
        return next;
      });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <>
      <Particles />
      <div className="grain" aria-hidden="true" />
      <Cursor />
      {route === 'admin' ? (
        <Suspense fallback={<div className="adm-center"><p className="px">Loading…</p></div>}>
          <AdminPage />
        </Suspense>
      ) : route === 'contact' ? (
        <ContactPage />
      ) : (
        <>
          {bootRoute === 'home' && !ready && <Loader onDone={() => setReady(true)} />}
          <Header ready={ready} />
          <main>
            <Hero ready={ready} />
            <Marquee />
            <About />
            <Experience />
            <Skills />
            <Projects />
            <Education />
            <Credentials />
            <Activities />
            <Contact />
          </main>
          <Animations />
        </>
      )}
    </>
  );
}

export default App;
