"""Add tariff_category to consumer_master

Revision ID: 001_add_tariff_category
Revises: 
Create Date: 2026-07-24
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '001_add_tariff_category'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('consumer_master', sa.Column('tariff_category', sa.String(length=30), nullable=False, server_default='LTDS-II'))
    op.create_index(op.f('ix_consumer_master_tariff_category'), 'consumer_master', ['tariff_category'], unique=False)

def downgrade():
    op.drop_index(op.f('ix_consumer_master_tariff_category'), table_name='consumer_master')
    op.drop_column('consumer_master', 'tariff_category')
