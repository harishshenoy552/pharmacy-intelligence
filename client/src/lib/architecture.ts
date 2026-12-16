// Content for the "Under the Hood" live architecture diagram.
// Nodes and edges are laid out on a 1200 × 640 SVG canvas.

export type ArchNode = {
  id: string;
  label: string;
  sub: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: "band" | "optional";
  accent?: "bronze" | "silver" | "gold";
  capability: string;
  role: string;
  details: string[];
};

export const NODES: ArchNode[] = [
  {
    id: "uc", label: "Unity Catalog — governance across every layer", sub: ["access control · lineage · PHI & contract tags · row/column masking · audit"],
    x: 200, y: 20, w: 980, h: 50, kind: "band",
    capability: "Unity Catalog", role: "Governs data, models, Genie and the app end to end.",
    details: [
      "Tags for PHI and contract confidentiality drive column masks and row filters by role.",
      "Column-level lineage from source to each KPI supports the 'show your work' principle.",
      "System tables log queries, Genie questions and access for audit.",
    ],
  },
  {
    id: "sources", label: "Source data", sub: ["Claims", "PBM remittances (835)", "PBM contracts", "Acquisition costs", "Store master", "Customer baskets"],
    x: 20, y: 110, w: 150, h: 380,
    capability: "Pharmacy source systems", role: "Systems of record that feed the platform.",
    details: ["Pharmacy claims and reversals", "PBM 835 remittance files and fee statements", "Contract documents", "Wholesaler invoices and credits", "Store master and de-identified customer baskets"],
  },
  {
    id: "ingest", label: "Ingestion", sub: ["Lakeflow Connect", "Auto Loader", "Volumes"],
    x: 195, y: 240, w: 145, h: 130,
    capability: "Lakeflow Connect, Auto Loader, Volumes", role: "Land claims, PBM remittances, contracts, acquisition costs, and store/customer data.",
    details: ["Managed connectors for databases and SaaS sources", "Auto Loader picks up new files incrementally", "Contract PDFs and 835 files land in Unity Catalog Volumes"],
  },
  {
    id: "bronze", label: "Bronze", sub: ["raw · append-only", "kept as received"], accent: "bronze",
    x: 385, y: 250, w: 120, h: 110,
    capability: "Delta Lake", role: "Raw, append-only tables. Source files are kept as received for auditability.",
    details: ["claims_raw", "remittance_835_raw", "contracts_raw", "acquisition_cost_raw", "store_master_raw", "customer_basket_raw"],
  },
  {
    id: "silver", label: "Silver", sub: ["cleansed", "conformed", "de-identified"], accent: "silver",
    x: 525, y: 250, w: 120, h: 110,
    capability: "Lakeflow Spark Declarative Pipelines", role: "Cleansed and conformed data with data-quality expectations.",
    details: [
      "Claims matched to remittances by claim ID; NDC standardized; PBM and plan keys conformed.",
      "Contract terms parsed into structured clauses (floors, dispensing fees, effective dates).",
      "Customer data de-identified and consent-filtered before it reaches Silver.",
      "Expectations quarantine bad records rather than dropping them.",
    ],
  },
  {
    id: "gold", label: "Gold", sub: ["business marts", "+ evidence_tier"], accent: "gold",
    x: 665, y: 250, w: 120, h: 110,
    capability: "Delta Lake business marts", role: "One table per screen, each carrying an evidence_tier column assigned in the pipeline.",
    details: ["gp_bridge_monthly", "pbm_margin_per_script", "rx_expected_vs_realized", "leakage_candidates", "retention_risk_scores", "store_opportunity_scores", "value_drivers · data_readiness"],
  },
  {
    id: "metric", label: "Metric Views", sub: ["semantic layer"],
    x: 835, y: 110, w: 160, h: 70,
    capability: "Unity Catalog Metric Views", role: "One governed definition of gross profit, margin per script and leakage.",
    details: ["Shared by the app, Genie and any dashboards so the numbers never drift"],
  },
  {
    id: "sql", label: "SQL warehouse", sub: ["Databricks SQL"],
    x: 835, y: 200, w: 160, h: 70,
    capability: "Databricks SQL warehouses", role: "Profitability queries behind every tab.",
    details: ["Queries Gold tables and Metric Views", "Runs with the signed-in user's Unity Catalog permissions"],
  },
  {
    id: "ml", label: "MLflow · Model Serving", sub: ["scoring · simulators"],
    x: 835, y: 290, w: 160, h: 70,
    capability: "MLflow, Model Serving", role: "Leakage detection, retention scoring, growth scoring and simulators.",
    details: ["Models tracked and versioned in MLflow", "Contract, MFP, retention and value simulators run as app logic or serving endpoints over Gold inputs", "Slider changes recompute without touching source data"],
  },
  {
    id: "genie", label: "Genie space", sub: ["+ Mosaic AI", "AI Gateway"],
    x: 835, y: 380, w: 160, h: 90,
    capability: "Genie space + Mosaic AI (Foundation Model APIs, AI Gateway)", role: "Pharmacy Genie: governed SQL over Gold tables, with evidence-tier tagging.",
    details: [
      "Configured on Gold tables and Metric Views with curated instructions, example SQL and certified queries.",
      "Post-processing tags each statement with its evidence tier and adds cautions and safer alternatives.",
      "Responses show calculation steps, source table and SQL.",
    ],
  },
  {
    id: "app", label: "Databricks App", sub: ["10 tabs", "+ Pharmacy Genie", "SSO · UC permissions"],
    x: 1020, y: 200, w: 160, h: 150,
    capability: "Databricks Apps", role: "Hosts the ten-tab front end with SSO and Unity Catalog permissions inherited.",
    details: [
      "Live today: ten tabs, Pharmacy Genie (scripted), shared Action Center and dispute workflow",
      "Records who made each change from the signed-in user's identity",
      "Drafts dispute packages for human approval; nothing is sent to a PBM",
      "Would query Gold through a SQL warehouse using the signed-in user's permissions",
    ],
  },
  {
    id: "lakebase", label: "Lakebase · live", sub: ["tasks · disputes", "audit trail · pilot"],
    x: 1020, y: 390, w: 160, h: 80,
    capability: "Lakebase (managed Postgres)", role: "Connected and live: the shared write-back store everyone using the app sees.",
    details: [
      "tasks: owner, team, due date, status, expected value, recorded result",
      "disputes: stage, evidence checklist, approval, PBM outcome, denial reason",
      "audit_events: who changed what, and when",
      "notifications: alerts per team",
      "pilot_plan: treated vs comparison group, measured results",
      "Syncing confirmed outcomes back to Delta isn't set up yet",
    ],
  },
  {
    id: "share", label: "Delta Sharing", sub: ["optional"], kind: "optional",
    x: 625, y: 510, w: 130, h: 50,
    capability: "Delta Sharing", role: "Share governed datasets with the customer or partners without copying.",
    details: ["Optional — e.g. share leakage findings with a PBM during a dispute"],
  },
  {
    id: "jobs", label: "Lakeflow Jobs — orchestration", sub: ["scheduled refresh · simulators · model scoring"],
    x: 200, y: 580, w: 980, h: 44, kind: "band",
    capability: "Lakeflow Jobs", role: "Scheduled refresh, simulators and model scoring.",
    details: ["Triggers the pipeline on a schedule or when new files land", "Runs batch scoring for leakage, retention and growth models"],
  },
];

export type ArchEdge = { id: string; d: string };
export const EDGES: ArchEdge[] = [
  { id: "src-ing", d: "M170 305 L195 305" },
  { id: "ing-bronze", d: "M340 305 L385 305" },
  { id: "bronze-silver", d: "M505 305 L525 305" },
  { id: "silver-gold", d: "M645 305 L665 305" },
  { id: "gold-metric", d: "M785 272 C 812 272, 808 145, 835 145" },
  { id: "metric-sql", d: "M915 180 L915 200" },
  { id: "gold-sql", d: "M785 290 C 812 290, 808 235, 835 235" },
  { id: "gold-ml", d: "M785 315 C 812 315, 808 325, 835 325" },
  { id: "gold-genie", d: "M785 340 C 812 340, 808 425, 835 425" },
  { id: "sql-app", d: "M995 235 C 1008 235, 1008 250, 1020 250" },
  { id: "ml-app", d: "M995 325 C 1008 325, 1008 300, 1020 300" },
  { id: "genie-app", d: "M995 425 C 1010 425, 1008 335, 1020 335" },
  { id: "app-lakebase", d: "M1100 350 L1100 390" },
  { id: "lakebase-gold", d: "M1070 470 C 1050 548, 800 548, 762 362" },
  { id: "gold-share", d: "M690 360 L690 510" },
  { id: "jobs-pipe", d: "M445 580 L445 490" },
];

export type FlowStep = { title: string; text: string; nodes: string[]; edges: string[]; reverse?: string[] };
export type Flow = { id: string; label: string; steps: FlowStep[] };

export const FLOWS: Flow[] = [
  {
    id: "e2e",
    label: "End to end",
    steps: [
      { title: "Source data lands", text: "Claims, remits, contracts, costs, stores and customers arrive through Lakeflow Connect and Auto Loader.", nodes: ["sources", "ingest", "uc"], edges: ["src-ing"] },
      { title: "Raw into Bronze", text: "Files are written to Bronze Delta tables exactly as received, for auditability.", nodes: ["ingest", "bronze", "uc"], edges: ["ing-bronze"] },
      { title: "Silver → Gold with evidence_tier", text: "Declarative pipelines cleanse, conform and de-identify, then build Gold marts. Every Gold record gets an evidence_tier.", nodes: ["bronze", "silver", "gold", "uc"], edges: ["bronze-silver", "silver-gold"] },
      { title: "Serve governed data", text: "Gold feeds Metric Views, the SQL warehouse, Model Serving and the Genie space — all under Unity Catalog.", nodes: ["gold", "metric", "sql", "ml", "genie", "uc"], edges: ["gold-metric", "metric-sql", "gold-sql", "gold-ml", "gold-genie"] },
      { title: "Into the app", text: "The Databricks App renders the ten tabs and Pharmacy Genie with the signed-in user's permissions.", nodes: ["sql", "ml", "genie", "app", "uc"], edges: ["sql-app", "ml-app", "genie-app"] },
      { title: "Actions written to Lakebase", text: "Approvals and recorded outcomes are written to Lakebase from the Action Center.", nodes: ["app", "lakebase", "uc"], edges: ["app-lakebase"] },
      { title: "Realized syncs back", text: "Outcomes sync back to Delta, so Recoverable becomes Realized and the Value tab rolls it up.", nodes: ["lakebase", "gold", "uc"], edges: ["lakebase-gold"] },
    ],
  },
  {
    id: "refresh",
    label: "Pipeline refresh",
    steps: [
      { title: "Scheduled refresh", text: "Lakeflow Jobs triggers the pipeline on a schedule or when new files land.", nodes: ["jobs", "bronze", "silver", "gold"], edges: ["jobs-pipe"] },
      { title: "Ingest new files", text: "Auto Loader picks up only the new claims and 835 files.", nodes: ["sources", "ingest", "bronze"], edges: ["src-ing", "ing-bronze"] },
      { title: "Expectations run", text: "Data-quality expectations quarantine bad records instead of dropping them.", nodes: ["bronze", "silver"], edges: ["bronze-silver"] },
      { title: "Gold rebuilt", text: "Gold marts and evidence tiers are recomputed; models are re-scored.", nodes: ["silver", "gold", "ml", "jobs"], edges: ["silver-gold", "gold-ml"] },
    ],
  },
  {
    id: "genie",
    label: "Ask Pharmacy Genie",
    steps: [
      { title: "A user asks a question", text: "The question goes from the app to a Genie space configured on Gold tables and Metric Views.", nodes: ["app", "genie"], edges: ["genie-app"], reverse: ["genie-app"] },
      { title: "Genie writes governed SQL", text: "Genie uses curated instructions, example SQL and certified queries.", nodes: ["genie", "metric", "gold", "uc"], edges: ["gold-genie", "gold-metric"], reverse: ["gold-genie"] },
      { title: "Runs with the user's permissions", text: "The SQL runs under the signed-in user's Unity Catalog permissions — masks and row filters apply.", nodes: ["gold", "genie", "uc"], edges: ["gold-genie"] },
      { title: "Tagged answer returns", text: "Each statement is tagged by evidence tier, with cautions, safer alternatives, steps, source table and SQL.", nodes: ["genie", "app"], edges: ["genie-app"] },
    ],
  },
  {
    id: "writeback",
    label: "Action write-back",
    steps: [
      { title: "Create a task or dispute", text: "A user creates a dispute or task in the app. It is saved to the shared Lakebase tables (live today).", nodes: ["app", "lakebase"], edges: ["app-lakebase"] },
      { title: "Approve and submit", text: "Finance approves the evidence package and marks it submitted. Each step is written to the audit trail, and the next team is notified.", nodes: ["app", "lakebase"], edges: ["app-lakebase"] },
      { title: "PBM outcome confirmed", text: "The recorded outcome (recovered, partial or denied) updates win rates and the Learning panel. Only confirmed recoveries count as Realized.", nodes: ["lakebase", "app"], edges: [], reverse: ["app-lakebase"] },
      { title: "Synced to Delta (production)", text: "In production, confirmed outcomes would sync to Delta so Gold and the Value tab share one Realized total. Not set up in the prototype.", nodes: ["lakebase", "gold", "uc"], edges: ["lakebase-gold"] },
    ],
  },
];

export const COMPONENT_MAP: { layer: string; capability: string; role: string }[] = [
  { layer: "Ingestion", capability: "Lakeflow Connect, Auto Loader, Volumes", role: "Land claims, PBM remittances, contracts, acquisition costs, and store/customer data" },
  { layer: "Storage", capability: "Delta Lake on cloud object storage", role: "Open, versioned tables across Bronze, Silver, and Gold" },
  { layer: "Transformation", capability: "Lakeflow Spark Declarative Pipelines", role: "Medallion pipeline with data quality expectations" },
  { layer: "Orchestration", capability: "Lakeflow Jobs", role: "Scheduled refresh, simulators, and model scoring" },
  { layer: "Governance", capability: "Unity Catalog", role: "Access control, lineage, PHI and contract-confidentiality tags, row/column masking, audit" },
  { layer: "Semantic layer", capability: "Unity Catalog Metric Views", role: "One governed definition of gross profit, margin per script, and leakage" },
  { layer: "Analytics and ML", capability: "Databricks SQL warehouses, MLflow, Model Serving", role: "Profitability queries, leakage detection, retention scoring, growth scoring" },
  { layer: "Assistant", capability: "Genie space plus Mosaic AI (Foundation Model APIs, AI Gateway)", role: "Pharmacy Genie: governed SQL over Gold tables, with evidence-tier tagging" },
  { layer: "Application", capability: "Databricks Apps", role: "Hosts the ten-tab front end with SSO and Unity Catalog permissions inherited" },
  { layer: "Operational data", capability: "Lakebase (managed Postgres), live", role: "Shared tasks, disputes, audit trail, team notifications and pilot plan" },
  { layer: "Sharing (optional)", capability: "Delta Sharing", role: "Share governed datasets with the customer or partners without copying" },
];

export const GOLD_FEEDS: { table: string; feeds: string; path: string }[] = [
  { table: "gp_bridge_monthly", feeds: "Executive Overview waterfall", path: "/" },
  { table: "pbm_margin_per_script", feeds: "PBM Profitability, contract simulator inputs", path: "/pbm" },
  { table: "rx_expected_vs_realized", feeds: "Rx Economics, MFP simulator", path: "/economics" },
  { table: "leakage_candidates", feeds: "Leakage Recovery, with clause reference and evidence tier", path: "/leakage" },
  { table: "retention_risk_scores", feeds: "Customer Retention", path: "/retention" },
  { table: "store_opportunity_scores", feeds: "Growth Opportunities", path: "/growth" },
  { table: "value_drivers · data_readiness", feeds: "Value tab and Discovery Tracker", path: "/value" },
];

export const PROTO_TO_PROD: { aspect: string; prototype: string; production: string }[] = [
  { aspect: "Data", prototype: "Synthetic data generated inside the app (not yet in Delta)", production: "Pharmacy claims, remits, contracts via Lakeflow Connect" },
  { aspect: "Governance", prototype: "Illustrative", production: "Unity Catalog policies, masking, lineage, audit" },
  { aspect: "Action Center & disputes", prototype: "Live on Lakebase: shared tasks, dispute stages, audit trail (synthetic content)", production: "Same tables with real owners, claim evidence and PBM outcomes" },
  { aspect: "Realized value", prototype: "Confirmed recoveries + recorded task results, read from Lakebase", production: "Synced to Delta so Gold, Value tab and finance share one total" },
  { aspect: "Pharmacy Genie", prototype: "Pre-scripted demo responses", production: "Genie space on certified Gold tables" },
  { aspect: "Validation", prototype: "90-day pilot plan saved in Lakebase; measured results from recorded outcomes", production: "Pilot with a comparison group (a PBM or store cohort)" },
  { aspect: "Real data slice", prototype: "CSV checked in the browser only, patient columns refused", production: "Remittance files via Volumes and the pipeline" },
];

export const WRITEBACK_TABLES: { table: string; holds: string; usedBy: string; path: string }[] = [
  { table: "pharmacy_app.tasks", holds: "Owner, team, due date, status, expected value, recorded result", usedBy: "Action Center", path: "/actions" },
  { table: "pharmacy_app.disputes", holds: "Stage, evidence checklist, draft, approval, PBM outcome, denial reason", usedBy: "Leakage Recovery", path: "/leakage" },
  { table: "pharmacy_app.audit_events", holds: "Who changed what, and when", usedBy: "Action Center history", path: "/actions" },
  { table: "pharmacy_app.notifications", holds: "Alerts for each team", usedBy: "Notification bell", path: "/actions" },
  { table: "pharmacy_app.pilot_plan", holds: "Treated vs comparison group, schedule, measured results", usedBy: "Discovery Tracker", path: "/discovery" },
];
