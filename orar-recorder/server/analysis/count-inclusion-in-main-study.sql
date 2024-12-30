select
  inclusion_in_main_study
, count(*) as count
from sampler_demographic
group by inclusion_in_main_study
