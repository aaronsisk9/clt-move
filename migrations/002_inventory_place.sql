alter table inventory add column if not exists place text not null default 'furniture';
update inventory set place = 'shed' where id in ('i9', 'i10', 'i11');
update inventory set notes = 'Surplus shelving: Move vs Sell/Donate. Kept on Furniture because it may be indoor or shed shelving.'
  where id = 'i14' and notes = 'Surplus shelving: Move vs Sell/Donate.';
