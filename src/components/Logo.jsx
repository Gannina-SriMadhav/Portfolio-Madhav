/** Pixel "M" mark. Silver cells with a single crimson pixel at the notch. Shares its grid with /public/favicon.svg. */
const GRID = ['#.....#', '##...##', '#.#.#.#', '#..o..#', '#.....#', '#.....#', '#.....#'];

const Logo = ({ className = '', title }) => (
  <svg className={`logo ${className}`} viewBox="0 0 7 7" shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    {GRID.flatMap((row, y) =>
      row.split('').map((c, x) =>
        c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" className={c === 'o' ? 'logo-red' : 'logo-fg'} />,
      ),
    )}
  </svg>
);

export default Logo;
