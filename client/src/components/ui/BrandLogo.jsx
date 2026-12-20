export const BrandLogo = ({ compact = false }) => (
  <div className="flex items-center select-none">
    <img
      src="/ruzann-logo.png"
      alt="Ruzann"
      className={`${compact ? 'h-8' : 'h-10'} w-auto object-contain`}
    />
  </div>
);
