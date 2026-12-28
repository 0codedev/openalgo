"""
WealthOS Extension Package for OpenAlgo.

Centralizes all custom WealthOS routes, redirects, and hooks outside of
upstream OpenAlgo core files so future `git merge upstream/main` syncs stay
clean and near-zero conflict.
"""

from wealthos_ext.auth_blueprint import wealthos_auth_bp
from wealthos_ext.route_guards import install_route_guards


def register_wealthos(app) -> None:
    """Register all WealthOS blueprints and before_request guards on the Flask app."""
    if "wealthos_auth" not in app.blueprints:
        app.register_blueprint(wealthos_auth_bp)
    install_route_guards(app)
