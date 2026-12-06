export const dispatchScope = () =>
  typeof window === "undefined"
    ? undefined
    : /^\/admin\/operations\/([a-f0-9]{24})(?:\/|$)/i.exec(
        window.location.pathname,
      )?.[1];
export const dispatchPath = (suffix: string) => {
  const id = dispatchScope();
  return id ? `/admin/operations/${id}/${suffix}` : `/dispatcher/${suffix}`;
};
export const fleetPath = (url: string) => {
  const id = dispatchScope();
  if (id) return `admin-api/dispatchers/${id}/${url}`;
  if (
    typeof window !== "undefined" &&
    /^\/admin\/orders\/[a-f0-9]{24}$/i.test(window.location.pathname) &&
    /^fleet\/orders\/[a-f0-9]{24}\/image$/i.test(url)
  )
    return url.replace(/^fleet\//, "admin-api/");
  return url;
};
