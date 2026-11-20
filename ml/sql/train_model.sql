CREATE OR REPLACE MODEL `${PROJECT}.${DATASET}.cod_risk_model`
OPTIONS (
  model_type = 'BOOSTED_TREE_CLASSIFIER',
  input_label_cols = ['label_rto'],
  data_split_method = 'CUSTOM',
  data_split_col = 'is_eval',
  enable_global_explain = TRUE,
  max_iterations = 50,
  auto_class_weights = FALSE
) AS
SELECT payment_mode, order_value_inr, is_first_order, prior_orders, prior_rto_count, address_completeness,
       missing_flat, missing_landmark, pincode_city_mismatch, pincode_rto_tier, order_hour_ist, num_items,
       city_tier, label_rto, (order_month = 6) AS is_eval
FROM `${PROJECT}.${DATASET}.order_history`;
