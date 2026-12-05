-- Function to recalculate competitor statistics based on current emails
CREATE OR REPLACE FUNCTION public.recalculate_competitor_stats(competitor_id_param uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_emails integer;
  v_first_email timestamp with time zone;
  v_last_email timestamp with time zone;
  v_avg_per_week numeric;
  v_common_day text;
  v_common_time time;
  v_days_diff numeric;
BEGIN
  -- Calculate total emails
  SELECT COUNT(*) INTO v_total_emails
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param;

  -- Get first and last email dates
  SELECT MIN(send_datetime), MAX(send_datetime)
  INTO v_first_email, v_last_email
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param;

  -- Calculate average emails per week
  IF v_first_email IS NOT NULL AND v_last_email IS NOT NULL THEN
    v_days_diff := EXTRACT(EPOCH FROM (v_last_email - v_first_email)) / 86400;
    
    IF v_days_diff >= 7 THEN
      v_avg_per_week := (v_total_emails::numeric / v_days_diff) * 7;
    ELSE
      v_avg_per_week := v_total_emails;
    END IF;
  ELSE
    v_avg_per_week := 0;
  END IF;

  -- Find most common send day
  SELECT day_of_week INTO v_common_day
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param
    AND day_of_week IS NOT NULL
  GROUP BY day_of_week
  ORDER BY COUNT(*) DESC
  LIMIT 1;

  -- Find most common send time (rounded to hour)
  SELECT time_of_day INTO v_common_time
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param
    AND time_of_day IS NOT NULL
  GROUP BY time_of_day
  ORDER BY COUNT(*) DESC
  LIMIT 1;

  -- Update competitor record
  UPDATE competitors
  SET
    total_emails = v_total_emails,
    first_email_date = v_first_email,
    last_email_date = v_last_email,
    avg_emails_per_week = v_avg_per_week,
    most_common_send_day = v_common_day,
    most_common_send_time = v_common_time,
    updated_at = now()
  WHERE id = competitor_id_param;
END;
$$;