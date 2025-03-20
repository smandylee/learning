select
  width
, height
, count(*) count
from video
group by width, height
