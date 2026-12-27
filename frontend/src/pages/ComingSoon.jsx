const ComingSoon = ({ title, icon = '✨', description }) => {
  return (
    <section className="coming-soon">
      <span className="coming-soon__icon" aria-hidden="true">{icon}</span>
      <h1>{title}</h1>
      <p>{description || 'This section is coming soon.'}</p>
    </section>
  );
};

export default ComingSoon;
