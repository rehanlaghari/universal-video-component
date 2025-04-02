import { useEffect, useState } from "react";
import loadPlayer from "../../lib/utils/loadPlayer";

interface TestCaseProps {
  playerName: string;
}

const TestCase = ({ playerName }: TestCaseProps) => {
  const [result, setResult] = useState(false);

  useEffect(() => {
    loadPlayer(playerName, '/').then((value) => {
      console.log(value);
      setResult(true);
    }).catch((err) => {
      console.log(err);
      setResult(false);
    })
  }, []);

  return (
    <div>
      <span>Load {playerName}: </span>
      <span style={{ color: result ? 'green' : 'red' }}>{result ? 'success' : 'fail'}</span>
    </div>
  )
}

const LoadPlayerTest = () => {
  return (
    <div>
      <TestCase playerName='mpegts'></TestCase>
      <TestCase playerName='jsmpeg'></TestCase>
      <TestCase playerName='JessibucaPro'></TestCase>
      <TestCase playerName='NanoPlayer'></TestCase>
      <TestCase playerName='whatever'></TestCase>
    </div>
  )
}

export default LoadPlayerTest;