import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
} from 'react-router-dom';
import LoadPlayerTest from './routes/test/LoadPlayerTest';
import styles from './App.module.css'; // Import the CSS module
import NanoPlayerTest from './routes/test/NanoPlayerTest';
import UniversalPlayerTest from './routes/test/UniversalPlayerTest';
import VePlayerTest from './routes/test/VePlayerTest';
import ZoomTest from './routes/test/ZoomTest';

const AppLayout = () => (
  <div className={styles.appLayout}>
    <nav className={styles.sidebar}>
      <h2>Navigation</h2>
      <ul>
        <li><Link to="/">Load Player</Link></li>
        {/* Removed legacy test routes for mpegts/jsmpeg/jessibuca */}
        <li><Link to="/test/nano-player">NanoPlayer</Link></li>
        <li><Link to="/test/veplayer">VePlayer</Link></li>
        <li><Link to="/test/universal-player">UniversalPlayer</Link></li>
        <li><Link to="/test/zoom">Zoom</Link></li>
      </ul>
    </nav>
    {/* <hr /> */}
    <main className={styles.content}>
      <Routes>
        <Route path="/" element={<LoadPlayerTest />} />
        {/* Legacy routes removed */}
        <Route path="/test/nano-player" element={<NanoPlayerTest />} />
        <Route path="/test/veplayer" element={<VePlayerTest />} />
        <Route path="/test/universal-player" element={<UniversalPlayerTest />} />
        <Route path="/test/zoom" element={<ZoomTest />} />
      </Routes>
    </main>
  </div>
);

const App = () => (
  <Router>
    <AppLayout />
  </Router>
);

export default App;

// import { useEffect, useState } from 'react'
// import reactLogo from './assets/react.svg'
// import viteLogo from '/vite.svg'
// import './App.css'
// import loadPlayer from './lib/loadPlayer'

// function App() {
//   const [count, setCount] = useState(0)

//   useEffect(()=>{
//     loadPlayer('mpegts', '/').then((value)=>{
//       console.log(value);
//     }).catch((err)=>{
//       console.log(err);
//     })
//   }, []);

//   return (
//     <>
//       <div>
//         <a href="https://vitejs.dev" target="_blank">
//           <img src={viteLogo} className="logo" alt="Vite logo" />
//         </a>
//         <a href="https://react.dev" target="_blank">
//           <img src={reactLogo} className="logo react" alt="React logo" />
//         </a>
//       </div>
//       <h1>Vite + React</h1>
//       <div className="card">
//         <button onClick={() => setCount((count) => count + 1)}>
//           count is {count}
//         </button>
//         <p>
//           Edit <code>src/App.tsx</code> and save to test HMR
//         </p>
//       </div>
//       <p className="read-the-docs">
//         Click on the Vite and React logos to learn more
//       </p>
//     </>
//   )
// }

// export default App
