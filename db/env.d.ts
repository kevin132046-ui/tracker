declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    BACKGROUND_IMAGES: R2Bucket;
    /** Production only, private bucket, separate from media and branch previews. */
    DB_SNAPSHOTS?: R2Bucket;
    OPTIONFLOW_PREVIEW?: string;
    // Cloudflare Access in front of /api/ai (team domain, e.g. myteam.cloudflareaccess.com, and the
    // application AUD tags, comma-separated when workers.dev and preview URLs are separate applications).
    ACCESS_TEAM_DOMAIN?: string;
    ACCESS_AUD?: string;
    /** "open" lets the data routes answer without Cloudflare Access (e.g. a demo); anything else protects them once Access is set up. */
    DATA_ACCESS?: string;
    // Secrets set with `wrangler secret put`; never sent to the browser.
    ANTHROPIC_API_KEY?: string;
    OPENAI_API_KEY?: string;
    // Fallback ChatGPT model when the settings card leaves it blank.
    OPENAI_MODEL?: string;
    // Contact email for the User-Agent SEC requires on EDGAR requests.
    SEC_CONTACT?: string;
    // Massive (formerly Polygon.io) API key: the first source of US dividend pay dates. Server only.
    MASSIVE_API_KEY?: string;
    // OpenAI admin key for the organisation Usage API (free-token checks). Server only.
    OPENAI_ADMIN_KEY?: string;
  }
}
