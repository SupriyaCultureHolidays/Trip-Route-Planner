export default function Loader() {
  return (
    <div className="loader-wrapper">
      <div className="loader-ring" />
      <p className="loader-text">Extracting places and calculating route...</p>
      <div className="loader-dots">
        <span /><span /><span />
      </div>
    </div>
  );
}
