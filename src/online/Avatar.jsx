export function Avatar({ name, picture, size = 32 }) {
  return picture
    ? <img className="kf-pfp" src={picture} alt="" width={size} height={size} referrerPolicy="no-referrer" />
    : <span className="kf-pfp" aria-hidden="true" style={{ width: size, height: size }}>{name?.[0]?.toUpperCase() || '?'}</span>
}
