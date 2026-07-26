Here is the compiled list of architectural constraints derived directly from your design decisions. You can drop this into a SYSTEM\_CONSTRAINTS.md or CLAUDE.md file in future projects to keep AI assistants aligned with your engineering principles.

# **Architecture & System Design Constraints**

## **1\. Domain-Driven Math & Signal Selection**

* **Peer-Reviewed Foundation:** All signal features and mathematical formulas must be sourced from academic literature or primary domain research (e.g., Hasbrouck's OFI, Cartea-Jaimungal-Penalva Poisson intensity, López de Prado's fractional differencing)—never generic surface-level tutorials.  
* **Source Attribution:** Every mathematical model must include attribution detailing who introduced it, why it exists, and what specific physical or structural market constraint it measures.  
* **The 80/20 ROI Filter (Pruning Esoteric Complexity):** Reject mathematical models that add significant computational or architectural complexity if they only cover marginal edge cases (\<10% utility). Prioritize high-impact, robust fundamentals.

## **2\. Layered Architecture & Data Flow**

* **Decomposition to Atomic Numericals:** Complex indicators must be broken down into atomic numerical calculations and raw data streams before being composed into higher-order signals.  
* **Hierarchical Layer Priority:** Data must flow strictly through explicit execution layers:  
  * Layer 0 (Gate): Primary regime filters and stationarity checks.  
  * Layer 1 (Context): Macro reference levels and structural anchors.  
  * Layer 2 (Signal): Microstructure and momentum dynamics.  
  * Layer 3 (Confirmation): Cross-asset and breadth validation.  
  * Layer 4 (Risk & Sizing): Volatility-adjusted execution limits.  
  * Layer 5 & 6 (Sentiment & Patterns): Supplemental filtering only.

## **3\. Determinism, State Management & Guardrails**

* **Explicit State Machines:** System state transitions (e.g., normal $\\rightarrow$ caution $\\rightarrow$ tilt $\\rightarrow$ locked) must be governed by deterministic, rule-based state machines rather than probabilistic LLM outputs.  
* **Pre-Execution Gatekeeping:** Force explicit validation checks (e.g., pre-trade rule labeling gates) before executing any high-stakes actions. Mismatches between state and proposed action must trigger warnings or hard stops.  
* **Path-Dependent Labeling:** Track actions and trade outcomes using path-dependent techniques (e.g., Triple Barrier labeling) to decouple execution quality from outcome noise.

## **4\. Interface Contracts & Meta-Tooling**

* **Strict Schema Enforcement:** All data passed between agents, functions, or sub-systems must be enforced via strongly typed schemas (e.g., Pydantic models) to eliminate unstructured output failures.  
* **Standardized Prompt Engineering:** System prompts and agent interactions must follow structured guidelines (e.g., Role, Context, Task, Constraints, Output Requirements) benchmarked against provider best practices (Anthropic/Google).  
* **Targeted HUD vs. Alert Separation:** \* *Persistent View:* Reserve screen real estate strictly for real-time state and core context (Layers 0–2).  
  * *Alert-Only View:* Keep non-essential or event-driven signals off the main interface until a trigger threshold is breached.