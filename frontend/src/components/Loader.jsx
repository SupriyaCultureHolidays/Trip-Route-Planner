export default function Loader() {
  return (
    <div className="loader-wrapper">
      <div className="loader-ring" />
      <p className="loader-text">Calculating optimal route…</p>
      <div className="loader-dots">
        <span /><span /><span />
      </div>
    </div>
  );
}
