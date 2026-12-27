update inventory
set item = 'Storage building items to keep',
    decision = 'Consolidate',
    timing = 'Week 7 & Week 11',
    notes = 'Keep and restack on a mild dry day in Feb–Mar. Sell and donate are separate lines.',
    place = 'shed'
where id = 'i9' and item = 'Storage building seasonal items';

update inventory
set item = 'Tables to move',
    decision = 'Decide',
    timing = 'Tag Week 4 / decide Week 12',
    notes = 'Tag tables to move. Sell and donate are separate lines.',
    place = 'furniture'
where id = 'i12' and item = 'Tables (case-by-case)';

update inventory
set item = 'Cabinets to move',
    decision = 'Decide',
    timing = 'Audit Week 3 / decide Week 12',
    notes = 'Tag surplus cabinets to move. Sell and donate are separate lines.',
    place = 'furniture'
where id = 'i13' and item = 'Cabinets (case-by-case)';

update inventory
set item = 'Shelving to move',
    decision = 'Decide',
    timing = 'Audit Week 3 / pickups Week 13',
    notes = 'Tag surplus shelving to move. Kept on Furniture because it may be indoor or shed shelving.',
    place = 'furniture'
where id = 'i14' and item = 'Shelving (case-by-case)';

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i21', 'Storage building items to sell', 'Sell', 'Week 7 & Week 11', 'Tag shed pieces to sell on a mild dry day in Feb–Mar.', 'shed', 'Plan'
where exists (select 1 from inventory where id = 'i9')
  and not exists (select 1 from inventory where id = 'i21');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i22', 'Storage building items to donate', 'Donate', 'Week 7 & Week 11', 'Tag shed pieces to donate on a mild dry day in Feb–Mar.', 'shed', 'Plan'
where exists (select 1 from inventory where id = 'i9')
  and not exists (select 1 from inventory where id = 'i22');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i15', 'Tables to sell', 'Sell', 'Tag Week 4 / decide Week 12', 'Tag tables to sell, piece by piece.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i12')
  and not exists (select 1 from inventory where id = 'i15');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i16', 'Tables to donate', 'Donate', 'Tag Week 4 / decide Week 12', 'Tag tables to donate, piece by piece.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i12')
  and not exists (select 1 from inventory where id = 'i16');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i17', 'Cabinets to sell', 'Sell', 'Audit Week 3 / decide Week 12', 'Tag surplus cabinets to sell.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i13')
  and not exists (select 1 from inventory where id = 'i17');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i18', 'Cabinets to donate', 'Donate', 'Audit Week 3 / decide Week 12', 'Tag surplus cabinets to donate.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i13')
  and not exists (select 1 from inventory where id = 'i18');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i19', 'Shelving to sell', 'Sell', 'Audit Week 3 / pickups Week 13', 'Tag surplus shelving to sell. Kept on Furniture because it may be indoor or shed shelving.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i14')
  and not exists (select 1 from inventory where id = 'i19');

insert into inventory (id, item, decision, timing, notes, place, updated_by)
select 'i20', 'Shelving to donate', 'Donate', 'Audit Week 3 / pickups Week 13', 'Tag surplus shelving to donate. Kept on Furniture because it may be indoor or shed shelving.', 'furniture', 'Plan'
where exists (select 1 from inventory where id = 'i14')
  and not exists (select 1 from inventory where id = 'i20');
