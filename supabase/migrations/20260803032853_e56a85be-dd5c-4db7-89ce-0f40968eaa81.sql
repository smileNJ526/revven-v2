CREATE TRIGGER fsaos_row_signal_trg
AFTER INSERT OR DELETE OR UPDATE ON prompts
FOR EACH ROW EXECUTE FUNCTION fsaos_row_signal();

CREATE TRIGGER fsaos_row_signal_trg
AFTER INSERT OR DELETE OR UPDATE ON user_scheduled_posts
FOR EACH ROW EXECUTE FUNCTION fsaos_row_signal();

DROP TRIGGER fsaos_row_signal_trg ON knowledge_base_chunks;