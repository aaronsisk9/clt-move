create table if not exists task_deps (
  task_id text not null,
  depends_on text not null,
  primary key (task_id, depends_on)
);
