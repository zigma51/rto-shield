SELECT *
FROM ML.EXPLAIN_PREDICT(
  MODEL `${PROJECT}.${DATASET}.cod_risk_model`,
  (
    SELECT
      'priya' AS scenario,
      'COD' AS payment_mode,
      1499 AS order_value_inr,
      1 AS is_first_order,
      0 AS prior_orders,
      0 AS prior_rto_count,
      0.5 AS address_completeness,
      1 AS missing_flat,
      0 AS missing_landmark,
      0 AS pincode_city_mismatch,
      0 AS pincode_rto_tier,
      11 AS order_hour_ist,
      1 AS num_items,
      1 AS city_tier
    UNION ALL
    SELECT
      'rahul' AS scenario,
      'COD' AS payment_mode,
      899 AS order_value_inr,
      1 AS is_first_order,
      0 AS prior_orders,
      0 AS prior_rto_count,
      1.0 AS address_completeness,
      0 AS missing_flat,
      0 AS missing_landmark,
      0 AS pincode_city_mismatch,
      1 AS pincode_rto_tier,
      14 AS order_hour_ist,
      1 AS num_items,
      2 AS city_tier
    UNION ALL
    SELECT
      'loyal_prepaid' AS scenario,
      'PREPAID' AS payment_mode,
      1299 AS order_value_inr,
      0 AS is_first_order,
      8 AS prior_orders,
      0 AS prior_rto_count,
      1.0 AS address_completeness,
      0 AS missing_flat,
      0 AS missing_landmark,
      0 AS pincode_city_mismatch,
      0 AS pincode_rto_tier,
      15 AS order_hour_ist,
      2 AS num_items,
      1 AS city_tier
  ),
  STRUCT(3 AS top_k_features)
);
