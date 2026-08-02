from sqlalchemy import inspect, text
from app.extensions import db

def run_auto_migrations(app):
    """
    Inspects all tables defined in SQLAlchemy metadata and automatically
    adds any missing columns to pre-existing database tables (PostgreSQL, MySQL, SQLite).
    """
    with app.app_context():
        try:
            inspector = inspect(db.engine)
            existing_tables = inspector.get_table_names()

            for table_name, model_table in db.metadata.tables.items():
                if table_name in existing_tables:
                    existing_cols = {c['name'] for c in inspector.get_columns(table_name)}
                    for col in model_table.columns:
                        if col.name not in existing_cols:
                            col_type = col.type.compile(db.engine.dialect)
                            
                            # Determine safe default clause for adding columns
                            default_clause = ""
                            if col.default is not None and col.default.arg is not None:
                                default_val = col.default.arg
                                if isinstance(default_val, str):
                                    default_clause = f" DEFAULT '{default_val}'"
                                elif isinstance(default_val, (int, float)):
                                    default_clause = f" DEFAULT {default_val}"
                                elif isinstance(default_val, bool):
                                    default_clause = f" DEFAULT {'true' if default_val else 'false'}"
                            elif col.name == 'status':
                                default_clause = " DEFAULT 'ACTIVE'"
                            elif col.name == 'tariff_category':
                                default_clause = " DEFAULT 'LTDS-II'"
                            elif col.name == 'is_active':
                                default_clause = " DEFAULT true"
                            elif col.name == 'email':
                                default_clause = " DEFAULT ''"

                            # Construct ALTER TABLE query (compatible with Postgres, MySQL, SQLite)
                            alter_sql = f"ALTER TABLE {table_name} ADD COLUMN {col.name} {col_type}{default_clause}"
                            app.logger.info(f"Auto-migrating missing column: {alter_sql}")
                            try:
                                with db.engine.connect() as conn:
                                    conn.execute(text(alter_sql))
                                    conn.commit()
                            except Exception as ex:
                                app.logger.warning(f"Failed to add column {col.name} to {table_name}: {ex}")
        except Exception as e:
            app.logger.warning(f"Error during auto-migration check: {e}")
