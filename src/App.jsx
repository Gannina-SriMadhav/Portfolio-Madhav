import { useState } from 'react';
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

function App() {
  const [ready, setReady] = useState(false);
  return (
    <>
      <Particles />
      <div className="grain" aria-hidden="true" />
      <Cursor />
      <Loader onDone={() => setReady(true)} />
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
  );
}

export default App;
