import { Link } from 'react-router-dom';
import { LogoMark } from '../components/Logo';

export default function NotFound() {
  return (
    <div className="container-page grid place-items-center py-28 text-center">
      <LogoMark size={84} />
      <h1 className="mt-6 text-5xl font-semibold">Nothing was handed back here</h1>
      <p className="mt-3 max-w-md text-muted">That page does not exist. The inventory says otherwise, but the inventory is wrong.</p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className="btn-primary">Back home</Link>
        <Link to="/docs" className="btn-secondary">Read the docs</Link>
      </div>
    </div>
  );
}
