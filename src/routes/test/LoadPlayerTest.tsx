import { useEffect, useState } from "react";
import loadPlayer from "../../lib/utils/loadPlayer";
import "./Material.css";

interface TestCaseProps {
  playerName: string;
}

const TestCase = ({ playerName }: TestCaseProps) => {
  const [result, setResult] = useState<boolean | null>(null);

  useEffect(() => {
    loadPlayer(playerName, '/').then((value) => {
      console.log(value);
      setResult(true);
    }).catch((err) => {
      console.log(err);
      setResult(false);
    })
  }, []);

  const status = result === null ? { label: 'pending', cls: '' } : result ? { label: 'success', cls: 'success' } : { label: 'failed', cls: 'error' };
  return (
    <li className="md-list-item">
      <span>{playerName}</span>
      <span className={`md-chip ${status.cls}`}>{status.label}</span>
    </li>
  )
}

const LoadPlayerTest = () => {
  const [rerunKey, setRerunKey] = useState(0);

  return (
    <div>
      <div className="md-appbar">Load Player Assets</div>
      <div className="md-container">
        <div className="md-card">
          <div className="md-title">Script loading status</div>
          <ul className="md-list" key={rerunKey}>
            <TestCase playerName='VePlayer' />
            <TestCase playerName='NanoPlayer' />
            <TestCase playerName='whatever' />
          </ul>
          <div className="md-actions">
            <button className="md-button" onClick={() => setRerunKey(k => k + 1)}>Rerun checks</button>
            <button className="md-button tonal" onClick={() => window.location.reload()}>Reload page</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default LoadPlayerTest;
