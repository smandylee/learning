select
  length(input) input
, length(output) output
, length(input) + length(output) total
, method
, url
from log
group by method, url
order by total desc
