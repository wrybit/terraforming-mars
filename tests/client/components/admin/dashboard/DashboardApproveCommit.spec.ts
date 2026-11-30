import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../../getLocalVue';
import DashboardApproveCommit from '@/client/components/admin/dashboard/DashboardApproveCommit.vue';
import {ServerDashboard} from '@/common/admin/ServerDashboard';

const dashboard = {playersOnline: 3} as ServerDashboard;

describe('DashboardApproveCommit', () => {
  it('asks before approving and names the players online', async () => {
    const wrapper = mount(DashboardApproveCommit, {...globalConfig, props: {dashboard, commit: 'abcdef123'}});
    expect(wrapper.find('button').text()).eq('Approve and update');
    await wrapper.find('button').trigger('click');
    expect(wrapper.text()).contains('Players online now: 3');
    expect(wrapper.text()).contains('Yes, approve');
  });
});
