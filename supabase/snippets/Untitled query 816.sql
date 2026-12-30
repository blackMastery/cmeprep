select count(*)
from questions q
where q.image_path like 'q/import/%'
  and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'question-images' and o.name = q.image_path
  );