"""
Migration: Add node grouping and new edge types support

This migration adds the following to the topology system:
- Node grouping fields (group_type, group_count)
- License server relationships
- New edge types (manages, licensed_by, members_of, routes_through)
"""

# Migration UP (apply changes)
def migrate_up(engine, session):
    """Apply schema changes for node grouping and licensing"""
    
    from sqlalchemy import text
    
    with engine.begin() as conn:
        # Add new columns to topology_nodes table
        try:
            conn.execute(text("""
                ALTER TABLE topology_nodes
                ADD COLUMN IF NOT EXISTS group_type VARCHAR(50) DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS group_count INTEGER DEFAULT NULL,
                ADD COLUMN IF NOT EXISTS license_server_id UUID DEFAULT NULL
            """))
            print("✓ Added node grouping columns to topology_nodes")
        except Exception as e:
            print(f"Note: Node grouping columns may already exist: {e}")
        
        # Create new JSONB column for advanced metadata
        try:
            conn.execute(text("""
                ALTER TABLE topology_nodes
                ADD COLUMN IF NOT EXISTS advanced_metadata JSONB DEFAULT '{}'::jsonb
            """))
            print("✓ Added advanced_metadata column")
        except Exception as e:
            print(f"Note: advanced_metadata column may already exist: {e}")
        
        # Add constraints
        try:
            conn.execute(text("""
                ALTER TABLE topology_nodes
                ADD CONSTRAINT check_group_count CHECK (group_count IS NULL OR group_count > 0)
            """))
            print("✓ Added check constraint for group_count")
        except Exception as e:
            print(f"Note: Constraint may already exist: {e}")


# Migration DOWN (revert changes)
def migrate_down(engine, session):
    """Revert schema changes"""
    
    from sqlalchemy import text
    
    with engine.begin() as conn:
        try:
            # Drop constraints first
            conn.execute(text("""
                ALTER TABLE topology_nodes
                DROP CONSTRAINT IF EXISTS check_group_count
            """))
            print("✓ Dropped check constraint")
        except Exception as e:
            print(f"Note: Constraint may not exist: {e}")
        
        try:
            # Drop new columns
            conn.execute(text("""
                ALTER TABLE topology_nodes
                DROP COLUMN IF EXISTS group_type,
                DROP COLUMN IF EXISTS group_count,
                DROP COLUMN IF EXISTS license_server_id,
                DROP COLUMN IF EXISTS advanced_metadata
            """))
            print("✓ Removed node grouping and licensing columns")
        except Exception as e:
            print(f"Note: Columns may not exist: {e}")


# Edge type validation: New types include 'manages', 'licensed_by', 'members_of', 'routes_through'
VALID_EDGE_TYPES = [
    'contains',
    'dataPath',
    'storagePath',
    'mgmtPath',
    'manages',
    'licensed_by',
    'members_of',
    'routes_through',
]
