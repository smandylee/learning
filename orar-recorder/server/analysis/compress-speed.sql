select
  avg((compress_finish_time * 1.0 - compress_start_time) / size)
from file
where compress_finish_time is not null
