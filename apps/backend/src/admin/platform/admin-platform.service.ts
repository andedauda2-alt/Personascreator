import { Injectable } from '@nestjs/common';
import { UserRole, CampaignStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminPlatformService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns a snapshot of platform-wide metrics for the admin dashboard.
   * All counts are computed in a single multi-query batch for efficiency.
   */
  async getStats() {
    const [
      totalBrands,
      totalCreators,
      activeBrands,
      activeCreators,
      verifiedBrands,
      verifiedCreators,
      suspendedUsers,
      totalCampaigns,
      campaignsByStatus,
      totalSubmissions,
      totalInvitations,
      totalReports,
      recentUsers,
      recentCampaigns,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: UserRole.BRAND } }),
      this.prisma.user.count({ where: { role: UserRole.INFLUENCER } }),
      this.prisma.user.count({ where: { role: UserRole.BRAND, isActive: true } }),
      this.prisma.user.count({ where: { role: UserRole.INFLUENCER, isActive: true } }),
      this.prisma.user.count({ where: { role: UserRole.BRAND, isVerified: true } }),
      this.prisma.user.count({ where: { role: UserRole.INFLUENCER, isVerified: true } }),
      this.prisma.user.count({ where: { isActive: false, role: { in: [UserRole.BRAND, UserRole.INFLUENCER] } } }),
      this.prisma.campaign.count(),
      this.prisma.campaign.groupBy({ by: ['status'], _count: { status: true } }),
      this.prisma.submission.count(),
      this.prisma.invitation.count(),
      this.prisma.report.count(),
      // 5 most recently registered users
      this.prisma.user.findMany({
        where: { role: { in: [UserRole.BRAND, UserRole.INFLUENCER] } },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, email: true, name: true, role: true, isActive: true, isVerified: true, createdAt: true },
      }),
      // 5 most recently created campaigns
      this.prisma.campaign.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          status: true,
          platform: true,
          createdAt: true,
          owner: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    // Shape the groupBy result into a keyed object for easy consumption
    const campaignStatusMap = Object.fromEntries(
      Object.values(CampaignStatus).map((s) => [s, 0]),
    ) as Record<CampaignStatus, number>;
    for (const row of campaignsByStatus) {
      campaignStatusMap[row.status] = row._count.status;
    }

    return {
      users: {
        totalBrands,
        totalCreators,
        activeBrands,
        activeCreators,
        verifiedBrands,
        verifiedCreators,
        suspendedUsers,
      },
      campaigns: {
        total: totalCampaigns,
        byStatus: campaignStatusMap,
      },
      submissions: { total: totalSubmissions },
      invitations: { total: totalInvitations },
      reports: { total: totalReports },
      recent: {
        users: recentUsers,
        campaigns: recentCampaigns,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
