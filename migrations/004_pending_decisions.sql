update inventory
set decision = 'Pending'
where decision in ('Decide', 'Consolidate', 'Empty')
   or decision is null
   or btrim(decision) = '';
