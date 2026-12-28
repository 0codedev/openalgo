"""
WealthOS Route Guards (extracted from blueprints/react_app.py).

Uses Flask's before_request hook so upstream react_app.py stays 100% untouched
across future upstream upgrades:
  - `/`        -> /auth/mock-upstox-login (signed out) or /dashboard (signed in)
  - `/broker`  -> /auth/mock-upstox-login
  - `/trading` -> /charts (preserves query parameters like ?symbol=...&exchange=...)
"""

from flask import redirect, request, session


def install_route_guards(app) -> None:
    if app.extensions.get("wealthos_route_guards_installed"):
        return

    @app.before_request
    def _wealthos_redirect_guards():
        path = request.path

        # Never intercept static assets, APIs, WebSockets, or auth callbacks
        if (
            path.startswith("/assets/")
            or path.startswith("/api/")
            or path.startswith("/auth/")
            or path.startswith("/static/")
            or path == "/vite.svg"
        ):
            return None

        if request.method not in ("GET", "HEAD"):
            return None

        # Root auto-entry
        if path == "/":
            if not session.get("logged_in") or not session.get("broker"):
                return redirect("/auth/mock-upstox-login")
            return redirect("/dashboard")

        # Broker select bypass
        if path == "/broker" or path == "/broker/":
            return redirect("/auth/mock-upstox-login")

        # Backwards-compatibility alias for upstream v2.0.4.4 (/trading -> /charts)
        if path == "/trading" or path == "/trading/":
            qs = request.query_string.decode("utf-8", errors="ignore")
            target = f"/charts?{qs}" if qs else "/charts"
            return redirect(target, code=302)

        return None

    app.extensions["wealthos_route_guards_installed"] = True
