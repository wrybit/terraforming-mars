import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../../getLocalVue';
import DashboardCommits from '@/client/components/admin/dashboard/DashboardCommits.vue';
import {DashboardDeployRun, ServerDashboard} from '@/common/admin/ServerDashboard';

const commit = (hash: string) => ({hash, time: '2026-10-13T12:00:00+02:00', title: `Commit ${hash}`});

function dashboardWith(head: string, upstream?: Array<string>): ServerDashboard {
  return {
    playersOnline: 2,
    build: {head, builtAt: 'n/a'},
    commits: [commit('bbbbbbbbb')],
    upstream: upstream === undefined ? undefined : {measuredAtMs: 0, branch: 'main', commits: upstream.map(commit)},
  } as ServerDashboard;
}

describe('DashboardCommits', () => {
  it('highlights the running commit and shows how far the server is behind', () => {
    const wrapper = mount(DashboardCommits, {...globalConfig, props: {dashboard: dashboardWith('bbbbbbb', ['aaaaaaaaa', 'bbbbbbbbb'])}});
    expect(wrapper.find('.server-dashboard-commit-live').text()).contains('Commit bbbbbbbbb');
    expect(wrapper.find('.server-dashboard-deploy-status').text()).eq('1 commits behind');
  });

  it('shows up to date when the server runs the newest commit', () => {
    const wrapper = mount(DashboardCommits, {...globalConfig, props: {dashboard: dashboardWith('aaaaaaaaa', ['aaaaaaaaa', 'bbbbbbbbb'])}});
    expect(wrapper.find('.server-dashboard-deploy-status').text()).eq('Up to date');
    expect(wrapper.text()).contains('Restart server');
  });

  it('counts a local build merge (side branch + main) by the branch commit it contains', () => {
    const dashboard = dashboardWith('fffffffff', ['ccccccccc', 'bbbbbbbbb', 'aaaaaaaaa']);
    // Build log: local merge commit, a main commit, then the branch commit
    dashboard.commits = [commit('fffffffff'), commit('eeeeeeeee'), commit('bbbbbbbbb')];
    const wrapper = mount(DashboardCommits, {...globalConfig, props: {dashboard}});
    expect(wrapper.find('.server-dashboard-commit-live').text()).contains('Commit bbbbbbbbb');
    expect(wrapper.find('.server-dashboard-deploy-status').text()).eq('1 commits behind');
  });

  it('asks before restarting and names the players online', async () => {
    const wrapper = mount(DashboardCommits, {...globalConfig, props: {dashboard: dashboardWith('bbbbbbbbb')}});
    // Without the deploy branch only the built commits, no status
    expect(wrapper.find('.server-dashboard-deploy-status').exists()).is.false;
    await wrapper.findAll('button').find((button) => button.text() === 'Restart server')!.trigger('click');
    expect(wrapper.text()).contains('Players online now: 2');
    expect(wrapper.text()).contains('Yes, restart');
  });

  it('marks the refused commit and offers its approval right there', () => {
    const dashboard = dashboardWith('bbbbbbbbb', ['aaaaaaaaa', 'bbbbbbbbb']);
    const refused: DashboardDeployRun = {measuredAtMs: 0, outcome: 'refused', blockedCommit: 'aaaaaaaaa', blockedRepository: 'game'};
    dashboard.deployRun = refused;
    const wrapper = mount(DashboardCommits, {...globalConfig, props: {dashboard}});
    const blocked = wrapper.findAll('.server-dashboard-commit-blocked');
    expect(blocked).has.length(1);
    expect(blocked[0].text()).contains('Not signed, the update is blocked');
    expect(blocked[0].find('button').text()).eq('Approve and update');
  });
});
