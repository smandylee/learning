import json
import pandas as pd
from datetime import datetime
import scipy.stats as stats
import os


def calculate_age(birth_date_str: str) -> int:
    """Calculate age from date of birth (YYYY-MM-DD format)"""
    birth_date = datetime.strptime(birth_date_str, "%Y-%m-%d")
    today = datetime.today()
    
    # Basic age calculation
    age = today.year - birth_date.year
    
    # Adjust if birthday hasn't occurred yet this year
    if (today.month, today.day) < (birth_date.month, birth_date.day):
        age -= 1
    
    return age


demog_path = r'c:\Users\pq\Downloads\rating\rating (1)\demographics.json'

# Read JSON file
# with open(demog_path, 'r', encoding='utf-8') as f:
#     demo = json.load(f)
    
demo = pd.read_json(demog_path)

path=r"c:\Users\pq\Downloads\rating\rating (1)\rating"
output_path=r"c:\Users\pq\Downloads\rating\output"


columns = ['task_name', 'filter', 'demo_type', 'p_value','data_counts','group_count','min_group']
results_df = pd.DataFrame(columns=columns)


# filter='none'
# demo_type='gender'

for filter in ['none','wrong','partial']:
    for demo_type in ['age','gender']:

        for file_path in os.listdir(path):
            print(file_path)
        #file_path = r'c:\Users\pq\Downloads\rating\rating (1)\rating\2_Frowning_v1_round_2.json'

        # Read JSON file
        # with open(file_path, 'r', encoding='utf-8') as f:
        #     data = json.load(f)

            #file_path='12_Puff Cheek_v1_round_2.json'
            df = pd.read_json(os.path.join(path, file_path))

            #make up the score for round2 data
            if 'round_2' in file_path:
                #df.loc[df.action_score_accuracy.isnull(), 'action_score_accuracy'] = 1
                continue
            #filter the grader's score, 1:acrrurate, 0.5:partial, 0:wrong, null:useless
            if filter=='none':
                ana_data = df[df.action_score_accuracy.notnull()]
            if filter=='wrong':
                ana_data = df[df.action_score_accuracy>0]
            if filter=='partial':
                ana_data = df[df.action_score_accuracy>0.5]

            ana_data = pd.merge(
            left=ana_data,
            right=demo,
            left_on='sampler_code',
            right_on='id',
            how='inner'  # or 'left' to keep all df entries
            )
            data_count=len(ana_data)
            accurate_count=len(ana_data[ana_data.action_score_accuracy==1])
            partial_count=len(ana_data[ana_data.action_score_accuracy==0.5])
            none_count=len(ana_data[ana_data.action_score_accuracy.isnull()])


            #compute the age distribution
            ana_data['age']=ana_data['date_of_birth'].apply(lambda x: calculate_age(x))



            # For age ranges/bins (if numerical ages)
            bins = [18,30, 40,50,  60,70,100]
            labels = ['20-30','30-40','40-50','50-60', '60-70'  ,'70+']
            ana_data['age_group']=pd.cut(ana_data['age'], bins=bins, labels=labels)

            #for each group of demographic, compute anova score



            # 1. Prepare data (assuming df has 'score' and 'age_group' columns)

            if demo_type=='age':
                group_col='age_group'
                groups = ana_data.groupby(group_col)['score'].apply(list)#.loc[lambda x: len(x) > 0]
                groups = groups[groups.apply(len) > 0] 
                #group count and the smallest group
                tmp=ana_data.groupby(group_col).size()
                tmp = tmp[tmp > 0]
                group_count=tmp.to_dict()
                min_group=min(group_count.values())
                

            if demo_type=='gender':
                group_col='gender'
                groups = ana_data.groupby(group_col)['score'].apply(list)
                tmp=ana_data.groupby(group_col).size()
                tmp = tmp[tmp > 0]
                group_count=tmp.to_dict()
                min_group=min(group_count.values())

            # Filter out empty groups
            #groups = {k: v for k, v in groups.items() if len(v) > 0}

            # 2. Check ANOVA assumptions
            # print("Group sizes:")
            # print(df['age_group'].value_counts())

            # 3. Perform one-way ANOVA

            if len(ana_data)<30:
                out_task_name=os.path.splitext(file_path)[0]
                p_value='not enough data 30'
                new_row = {
                'task_name': out_task_name,
                'filter': filter,
                'demo_type': demo_type,
                'p_value': p_value,
                'data_counts':data_count,
                'group_count':group_count,
                'min_group':min_group
                
                }

                results_df = pd.concat([results_df, pd.DataFrame([new_row])], ignore_index=True)
                
                continue





            if len(groups)<2:
                p_value='not enough group'
            else:
                f_value, p_value = stats.f_oneway(*groups)

            # 4. Interpret results
            alpha = 0.05
            # print(f"\nANOVA Results:")
            # print(f"F-value: {f_value:.4f}")
            # print(f"P-value: {p_value:.4f}")

            out_task_name=os.path.splitext(file_path)[0]
            new_row = {
            'task_name': out_task_name,
            'filter': filter,
            'demo_type': demo_type,
            'p_value': p_value,
            'data_counts':data_count,
            'group_count':group_count,
            'min_group':min_group
            }
            print(file_path)
            results_df = pd.concat([results_df, pd.DataFrame([new_row])], ignore_index=True)



results_df.to_excel(os.path.join(output_path, 'statistical_results4.xlsx'), 
                    index=False, 
                    sheet_name='Analysis Results')





file_path='12_Puff Cheek_v1_round_1.json'
df = pd.read_json(os.path.join(path, file_path))

#make up the score for round2 data
if 'round_2' in file_path:
    df.loc[df.action_score_accuracy.isnull(), 'action_score_accuracy'] = 1
#filter the grader's score, 1:acrrurate, 0.5:partial, 0:wrong, null:useless
if filter=='none':
    ana_data = df[df.action_score_accuracy.notnull()]
if filter=='wrong':
    ana_data = df[df.action_score_accuracy>0]
if filter=='partial':
    ana_data = df[df.action_score_accuracy>0.5]

ana_data = pd.merge(
left=ana_data,
right=demo,
left_on='sampler_code',
right_on='id',
how='inner'  # or 'left' to keep all df entries
)
data_count=len(ana_data)
accurate_count=len(ana_data[ana_data.action_score_accuracy==1])
partial_count=len(ana_data[ana_data.action_score_accuracy==0.5])
none_count=len(ana_data[ana_data.action_score_accuracy.isnull()])
if len(ana_data)<30:
    out_task_name=os.path.splitext(file_path)[0]
    p_value='not enough data 30'
    new_row = {
    'task_name': out_task_name,
    'filter': filter,
    'demo_type': demo_type,
    'p_value': p_value,
    'data_counts':data_count,
    'accurate_ratio':accurate_count/data_count,
    'partial_ratio':partial_count/data_count,
    'null_ratio':none_count/data_count,
    }

    results_df = pd.concat([results_df, pd.DataFrame([new_row])], ignore_index=True)
    print(file_path)

#compute the age distribution
ana_data['age']=ana_data['date_of_birth'].apply(lambda x: calculate_age(x))



# For age ranges/bins (if numerical ages)
bins = [18, 40,  60,100]
labels = ['20-40','40-60'   ,'60+']
ana_data['age_group']=pd.cut(ana_data['age'], bins=bins, labels=labels)

#for each group of demographic, compute anova score



# 1. Prepare data (assuming df has 'score' and 'age_group' columns)

if demo_type=='age':
    group_col='age_group'
    groups = ana_data.groupby(group_col)['score'].apply(list)#.loc[lambda x: len(x) > 0]
    groups = groups[groups.apply(len) > 0] 
if demo_type=='gender':
    group_col='gender'
    groups = ana_data.groupby(group_col)['score'].apply(list)
# Filter out empty groups
#groups = {k: v for k, v in groups.items() if len(v) > 0}

# 2. Check ANOVA assumptions
# print("Group sizes:")
# print(df['age_group'].value_counts())

# 3. Perform one-way ANOVA
if len(groups)<2:
    p_value='not enough group'
else:
    f_value, p_value = stats.f_oneway(*groups)

# 4. Interpret results
alpha = 0.05
# print(f"\nANOVA Results:")
# print(f"F-value: {f_value:.4f}")
# print(f"P-value: {p_value:.4f}")

out_task_name=os.path.splitext(file_path)[0]
new_row = {
'task_name': out_task_name,
'filter': filter,
'demo_type': demo_type,
'p_value': p_value,
'data_counts':data_count,
'accurate_ratio':accurate_count/data_count,
'partial_ratio':partial_count/data_count,
'null_ratio':none_count/data_count,
}