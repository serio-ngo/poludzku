declare namespace App {
    interface Locals {
        viewer: { token: string; login: string } | null;
        sessionState: "none" | "valid" | "expired";
    }
}
declare namespace Cloudflare {
    interface Env {
        GITHUB_APP_ID: string;
        GITHUB_CLIENT_ID: string;
    }
}
