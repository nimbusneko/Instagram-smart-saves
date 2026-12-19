-- SQLite 3.25+. Inputs are the two CSV exports from study.html.
-- Load with python analyze.py trials.csv events.csv; do not combine QA with human rows.
CREATE TABLE IF NOT EXISTS trials(
 trial_id TEXT PRIMARY KEY, participant TEXT NOT NULL, product TEXT NOT NULL CHECK(product IN ('Instagram')),
 condition TEXT NOT NULL CHECK(condition IN ('control','feature')), data_class TEXT NOT NULL CHECK(data_class IN ('human','qa')),
 trial_order INTEGER NOT NULL CHECK(trial_order IN (1,2)), timestamp TEXT NOT NULL, success INTEGER NOT NULL CHECK(success IN (0,1)),
 seconds REAL NOT NULL CHECK(seconds>=0), actions INTEGER NOT NULL CHECK(actions>=0), errors INTEGER NOT NULL CHECK(errors>=0),
 critical_error INTEGER NOT NULL CHECK(critical_error IN (0,1)), ease INTEGER CHECK(ease BETWEEN 1 AND 5), passes INTEGER,
 overhead_seconds REAL, start_error_seconds REAL, notes TEXT,
 UNIQUE(participant,product,condition,data_class), UNIQUE(participant,product,trial_order,data_class)
);
CREATE TABLE IF NOT EXISTS events(
 event_id TEXT PRIMARY KEY, trial_id TEXT NOT NULL REFERENCES trials(trial_id), event_name TEXT NOT NULL,
 elapsed_ms INTEGER NOT NULL CHECK(elapsed_ms>=0), detail TEXT
);
CREATE VIEW IF NOT EXISTS human_trials AS SELECT * FROM trials WHERE data_class='human';
CREATE VIEW IF NOT EXISTS pairs AS
 SELECT c.participant,c.product,c.trial_order AS control_order,c.success AS control_success,f.success AS feature_success,
 c.actions AS control_actions,f.actions AS feature_actions,c.seconds AS control_seconds,f.seconds AS feature_seconds,
 CASE WHEN c.success=1 AND f.success=1 AND c.actions>0 THEN 100.0*(c.actions-f.actions)/c.actions END AS action_reduction_pct,
 CASE WHEN c.success=1 AND f.success=1 THEN c.seconds-f.seconds END AS seconds_saved,
 f.critical_error AS feature_critical
 FROM human_trials c JOIN human_trials f ON c.participant=f.participant AND c.product=f.product
 WHERE c.condition='control' AND f.condition='feature' AND c.trial_order<>f.trial_order;
CREATE VIEW IF NOT EXISTS arm_metrics AS
 SELECT product,condition,COUNT(*) AS attempts, SUM(success) AS successes,ROUND(100.0*AVG(success),1) AS completion_pct,
 SUM(critical_error) AS critical_errors, ROUND(AVG(errors),2) AS mean_errors,ROUND(AVG(ease),2) AS mean_ease,
 COUNT(ease) AS ease_responses FROM human_trials GROUP BY product,condition;
CREATE VIEW IF NOT EXISTS paired_metrics AS
 WITH n AS (SELECT product,COUNT(*) AS pair_n,SUM(CASE WHEN control_success=1 AND feature_success=1 THEN 1 ELSE 0 END) AS both_success_n FROM pairs GROUP BY product),
 ar AS (SELECT product,action_reduction_pct AS v,ROW_NUMBER() OVER(PARTITION BY product ORDER BY action_reduction_pct) AS rn,COUNT(*) OVER(PARTITION BY product) AS cnt FROM pairs WHERE action_reduction_pct IS NOT NULL),
 tm AS (SELECT product,seconds_saved AS v,ROW_NUMBER() OVER(PARTITION BY product ORDER BY seconds_saved) AS rn,COUNT(*) OVER(PARTITION BY product) AS cnt FROM pairs WHERE seconds_saved IS NOT NULL),
 am AS (SELECT product,AVG(v) AS median_action_reduction_pct FROM ar WHERE rn IN ((cnt+1)/2,(cnt+2)/2) GROUP BY product),
 tmed AS (SELECT product,AVG(v) AS median_seconds_saved FROM tm WHERE rn IN ((cnt+1)/2,(cnt+2)/2) GROUP BY product)
 SELECT n.*,ROUND(am.median_action_reduction_pct,1) AS median_action_reduction_pct,ROUND(tmed.median_seconds_saved,1) AS median_seconds_saved FROM n LEFT JOIN am USING(product) LEFT JOIN tmed USING(product);
-- Funnel: a diagnostic event must be emitted at least once per trial; no event volume inflation.
CREATE VIEW IF NOT EXISTS event_funnel AS
 SELECT t.product,t.condition,e.event_name,COUNT(DISTINCT e.trial_id) AS trials_with_event
 FROM events e JOIN human_trials t USING(trial_id) GROUP BY t.product,t.condition,e.event_name;
-- Check order imbalance (possible practice effects) and data quality.
CREATE VIEW IF NOT EXISTS order_check AS SELECT product,control_order,COUNT(*) AS pair_count FROM pairs GROUP BY product,control_order;
CREATE VIEW IF NOT EXISTS action_reconciliation AS
 SELECT t.trial_id,t.actions,COUNT(e.event_id) AS logged_actions FROM trials t LEFT JOIN events e ON e.trial_id=t.trial_id AND e.event_name='control_action' GROUP BY t.trial_id HAVING t.actions<>COUNT(e.event_id);
