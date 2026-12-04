
import prisma from "../config/database.js";

export const completeProfile = async (req, res) => {
  try {
    // 1. Validate request body
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({
        error: "INVALID_REQUEST_BODY",
        message: "Request body is required and must be a JSON object.",
        example: {
          fullName: "John Doe",
          contactNumber: "09123456789",
          usn: "YOUR_USN",
          requestedRole: "STUDENT",
        },
      });
    }

    const { fullName, contactNumber, usn, requestedRole } = req.body;

    // 2. Validate required fields
    if (typeof fullName !== "string" || !fullName.trim()) {
      return res.status(400).json({
        error: "FULL_NAME_REQUIRED",
        message: "Full name is required and must be a non-empty string.",
      });
    }

    if (typeof requestedRole !== "string" ||
        !["STUDENT", "TEACHER"].includes(requestedRole)) {
      return res.status(400).json({
        error: "INVALID_REQUESTED_ROLE",
        message: "requestedRole must be either STUDENT or TEACHER.",
        allowedValues: ["STUDENT", "TEACHER"],
      });
    }

    if (
      contactNumber !== undefined &&
      contactNumber !== null &&
      typeof contactNumber !== "string"
    ) {
      return res.status(400).json({
        error: "INVALID_CONTACT_NUMBER",
        message: "contactNumber must be a string or null.",
      });
    }

    if (
      usn !== undefined &&
      usn !== null &&
      typeof usn !== "string"
    ) {
      return res.status(400).json({
        error: "INVALID_USN",
        message: "usn must be a string or null.",
      });
    }

    // 3. Verify authenticated user
    if (!req.user?.id) {
      return res.status(401).json({
        error: "UNAUTHENTICATED",
        message: "A valid authenticated user is required to complete a profile.",
      });
    }

    // 4. Check whether the profile already exists
    const existing = await prisma.profile.findUnique({
      where: { id: req.user.id },
    });

    if (existing) {
      return res.status(409).json({
        error: "PROFILE_ALREADY_EXISTS",
        message: "A profile already exists for this user.",
      });
    }

    // 5. Create profile
    const profile = await prisma.profile.create({
      data: {
        id: req.user.id,
        fullName: fullName.trim(),
        contactNumber:
          typeof contactNumber === "string"
            ? contactNumber.trim() || null
            : null,
        usn: typeof usn === "string" ? usn.trim() || null : null,
        requestedRole,
        role: "PENDING",
        approvalStatus: "PENDING",
      },
    });

    return res.status(201).json({
      message: "Profile submitted for approval.",
      profile,
    });
  } catch (error) {
    console.error("Profile creation error:", error);

    // 6. Handle known Prisma errors
    if (error.code === "P2002") {
      const target = error.meta?.target;

      return res.status(409).json({
        error: "UNIQUE_CONSTRAINT_VIOLATION",
        message: "A value that must be unique is already in use.",
        field: Array.isArray(target) ? target : target ?? "unknown",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        error: "FOREIGN_KEY_CONSTRAINT_VIOLATION",
        message: "The profile references a related record that does not exist.",
      });
    }

    if (error.code === "P2025") {
      return res.status(404).json({
        error: "RECORD_NOT_FOUND",
        message: "A required database record was not found.",
      });
    }

    // 7. Unexpected errors
    return res.status(500).json({
      error: "PROFILE_CREATION_FAILED",
      message: "An unexpected error occurred while creating the profile.",
      ...(process.env.NODE_ENV !== "production" && {
        details: error.message,
        code: error.code ?? null,
      }),
    });
  }
};

export const getMyProfile = async (req, res) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { id: req.user.id },
    });

    if (!profile) {
      return res.status(404).json({
        message: "Profile not found. Complete your profile first.",
      });
    }

    return res.status(200).json({ profile });
  } catch (error) {
    console.error("Profile lookup error:", error);

    return res.status(500).json({
      message: "Could not retrieve profile",
    });
  }
};

export const getPendingProfiles = async (req, res) => {
  try {
    const profiles = await prisma.profile.findMany({
      where: {
        approvalStatus: 'PENDING',
        requestedRole: {
          in: ['STUDENT', 'TEACHER'],
        },
      },
      select: {
        id: true,
        fullName: true,
        usn: true,
        requestedRole: true,
        approvalStatus: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    })

    res.json(profiles)
  } catch (error) {
    console.error('Get pending profiles error:', error)
    res.status(500).json({ message: 'Failed to fetch pending profiles' })
  }
}

export const approveProfile = async (req, res) => {
  try {
    const { id } = req.params

    const profile = await prisma.profile.findUnique({
      where: { id },
    })

    if (!profile || profile.approvalStatus !== 'PENDING') {
      return res.status(404).json({
        message: 'Pending application not found',
      })
    }

    const updatedProfile = await prisma.profile.update({
      where: { id },
      data: {
        role: profile.requestedRole,
        approvalStatus: 'APPROVED',
        reviewedAt: new Date(),
        rejectionReason: null,
      },
    })

    res.json({
      message: 'Application approved successfully',
      profile: updatedProfile,
    })
  } catch (error) {
    console.error('Approve profile error:', error)
    res.status(500).json({ message: 'Failed to approve application' })
  }
}

export const rejectProfile = async (req, res) => {
  try {
    const { id } = req.params
    const { rejectionReason } = req.body

    const profile = await prisma.profile.findUnique({
      where: { id },
    })

    if (!profile || profile.approvalStatus !== 'PENDING') {
      return res.status(404).json({
        message: 'Pending application not found',
      })
    }

    const updatedProfile = await prisma.profile.update({
      where: { id },
      data: {
        role: 'PENDING',
        approvalStatus: 'REJECTED',
        rejectionReason: rejectionReason?.trim() || null,
        reviewedAt: new Date(),
      },
    })

    res.json({
      message: 'Application rejected successfully',
      profile: updatedProfile,
    })
  } catch (error) {
    console.error('Reject profile error:', error)
    res.status(500).json({ message: 'Failed to reject application' })
  }
}

export const getApprovedMembers = async (req, res) => {
  try {
    const members = await prisma.profile.findMany({
      where: {
        approvalStatus: "APPROVED",
        role: {
          in: ["STUDENT", "TEACHER"],
        },
      },
      select: {
        id: true,
        fullName: true,
        usn: true,
        contactNumber: true,
        role: true,
        approvalStatus: true,
        createdAt: true,
      },
      orderBy: {
        fullName: "asc",
      },
    });

    res.json(members);
  } catch (error) {
    console.error("Get approved members error:", error);

    res.status(500).json({
      message: "Failed to fetch members",
    });
  }
};

export const getMemberTransactionHistory = async (req, res) => {
  try {
    const { profileId } = req.params;

    const profile = await prisma.profile.findUnique({
      where: {
        id: profileId,
      },
      select: {
        id: true,
        fullName: true,
        usn: true,
        role: true,
        outstandingBalance: true,

        borrowTransactions: {
          orderBy: {
            borrowedAt: 'desc',
          },
          include: {
            bookCopy: {
              include: {
                book: {
                  select: {
                    id: true,
                    title: true,
                    author: true,
                    isbn: true,
                  },
                },
              },
            },
            fines: true,
          },
        },

        fines: true,
      },
    });

    if (!profile) {
      return res.status(404).json({
        message: 'Member not found.',
      });
    }

    return res.status(200).json({
      member: {
        id: profile.id,
        fullName: profile.fullName,
        usn: profile.usn,
        role: profile.role,
        outstandingBalance: profile.outstandingBalance,
      },
      transactions: profile.borrowTransactions,
      fines: profile.fines,
    });
  } catch (error) {
    console.error('Get member transaction history error:', error);

    return res.status(500).json({
      message: 'Failed to retrieve member transaction history.',
    });
  }
};


export const clearMemberFines = async (req, res) => {
  try {
    const { profileId } = req.params

    const paymentDate = new Date()

    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.profile.findUnique({
        where: { id: profileId },
        select: {
          id: true,
          outstandingBalance: true,
        },
      })

      if (!profile) {
        throw new Error('MEMBER_NOT_FOUND')
      }

      const unpaidFines = await tx.fine.findMany({
        where: {
          profileId,
          paid: false,
        },
        select: {
          id: true,
          amount: true,
        },
      })

      if (unpaidFines.length === 0) {
        return {
          clearedCount: 0,
          totalPaid: 0,
          outstandingBalance: profile.outstandingBalance,
        }
      }

      const totalPaid = unpaidFines.reduce(
        (total, fine) => total + Number(fine.amount),
        0,
      )

      await tx.fine.updateMany({
        where: {
          profileId,
          paid: false,
        },
        data: {
          paid: true,
          paidAt: paymentDate,
        },
      })

      const updatedProfile = await tx.profile.update({
        where: { id: profileId },
        data: {
          outstandingBalance: {
            decrement: totalPaid,
          },
        },
        select: {
          outstandingBalance: true,
        },
      })

      return {
        clearedCount: unpaidFines.length,
        totalPaid,
        outstandingBalance: updatedProfile.outstandingBalance,
      }
    }, {
      isolationLevel: 'Serializable',
    })

    return res.status(200).json({
      message: result.clearedCount
        ? 'Cash payment recorded successfully.'
        : 'This member has no unpaid fines.',
      ...result,
      paidAt: result.clearedCount ? paymentDate : null,
    })
  } catch (error) {
    console.error('Clear member fines error:', error)

    if (error.message === 'MEMBER_NOT_FOUND') {
      return res.status(404).json({
        message: 'Member not found.',
      })
    }

    return res.status(500).json({
      message: 'Failed to record fine payment.',
    })
  }
}


export const getMyTransactionHistory = async (req, res) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: {
        id: req.user.id,
      },
      select: {
        id: true,
        fullName: true,
        usn: true,
        role: true,
        outstandingBalance: true,

        borrowTransactions: {
          orderBy: {
            borrowedAt: "desc",
          },
          include: {
            bookCopy: {
              include: {
                book: {
                  select: {
                    id: true,
                    title: true,
                    author: true,
                    isbn: true,
                  },
                },
              },
            },
            fines: true,
          },
        },

        fines: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!profile) {
      return res.status(404).json({
        message: "Profile not found.",
      });
    }

    return res.status(200).json({
      member: {
        id: profile.id,
        fullName: profile.fullName,
        usn: profile.usn,
        role: profile.role,
        outstandingBalance: profile.outstandingBalance,
      },
      transactions: profile.borrowTransactions,
      fines: profile.fines,
    });
  } catch (error) {
    console.error("Get my transaction history error:", error);

    return res.status(500).json({
      message: "Failed to retrieve your borrowing history.",
    });
  }
};
