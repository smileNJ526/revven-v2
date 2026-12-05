import { Navigate, generatePath, useLocation, useParams } from "react-router";

/**
 * Sends a retired 1.0 address to its 2.0 page. Path params, the query string
 * and the hash carry over, so invite codes (?code=), Supabase auth tokens
 * (#access_token…, type=recovery) and deep links keep working.
 */
export function LegacyRedirect({ to }: { to: string }) {
  const params = useParams();
  const { search, hash, state } = useLocation();
  return <Navigate to={`${generatePath(to, params)}${search}${hash}`} state={state} replace />;
}
