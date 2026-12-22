import './atoms.scss';
import logoMark from '../../assets/brand/logo-mark.svg';
export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className={`brand${compact ? ' brand--compact' : ''}`} role="img" aria-label="ApproveIt">
    <img className="brand__mark" src={logoMark} alt="" aria-hidden="true" />
    {!compact && <span className="brand__name">ApproveIt</span>}
  </span>;
}
