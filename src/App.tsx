import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
} from 'react-router-dom';
import LoadPlayerTest from './routes/test/LoadPlayerTest';
import Home from './routes/Home';
import styles from './App.module.css'; // Import the CSS module
import FlvPlayerTest from './routes/test/FlvPlayerTest';
import NanoPlayerTest from './routes/test/NanoPlayerTest';
import UniversalPlayerTest from './routes/test/UniversalPlayerTest';
import JSMpegPlayerTest from './routes/test/JSMpegPlayerTest';
import ZoomTest from './routes/test/ZoomTest';

const AppLayout = () => (
  <div className={styles.appLayout}>
    <nav className={styles.sidebar}>
      <h2>Navigation</h2>
      <ul>
        <li><Link to="/">Home</Link></li>
        <li><Link to="/test/load-player">loadPlayer</Link></li>
        <li><Link to="/test/mpegts-player">MpegtsPlayer</Link></li>
        <li><Link to="/test/jsmpeg-player">JSMpegPlayer</Link></li>
        <li><Link to="/test/jessibuca-player">JessibucaPlayer</Link></li>
        <li><Link to="/test/nano-player">NanoPlayer</Link></li>
        <li><Link to="/test/universal-player">UniversalPlayer</Link></li>
        <li><Link to="/test/zoom">Zoom</Link></li>
      </ul>
    </nav>
    {/* <hr /> */}
    <main className={styles.content}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/test/load-player" element={<LoadPlayerTest />} />
        <Route path="/test/mpegts-player" element={<FlvPlayerTest key='mpegts' playerType='mpegts' />} />
        <Route path="/test/jsmpeg-player" element={<JSMpegPlayerTest key='jsmpeg' playerType='jsmpeg' />} />
        <Route path="/test/jessibuca-player" element={<FlvPlayerTest key='jessibuca' playerType='jessibuca' />} />
        <Route path="/test/nano-player" element={<NanoPlayerTest />} />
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
