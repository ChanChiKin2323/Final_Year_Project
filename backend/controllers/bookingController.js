import { clerkClient } from "@clerk/express";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js"
import User from "../models/User.js";
import { inngest } from "../inngest/index.js";

const SEAT_ID_PATTERN = /^[A-Z]+[1-9]\d*$/

const normalizeSelectedSeats = (selectedSeats) => {
    if (!Array.isArray(selectedSeats) || selectedSeats.length === 0) {
        return { error: "showId and selectedSeats are required" }
    }

    const uniqueSeats = [...new Set(
        selectedSeats.map((seat) => (typeof seat === 'string' ? seat.trim().toUpperCase() : seat))
    )]

    if (uniqueSeats.length === 0 || uniqueSeats.some((seat) => typeof seat !== 'string' || !SEAT_ID_PATTERN.test(seat))) {
        return { error: "Invalid seat selection" }
    }

    return { seats: uniqueSeats }
}

const rollbackSeatLocks = async (showId, seats, userId) => {
    await Promise.all(
        seats.map((seat) =>
            Show.updateOne(
                { _id: showId, [`occupiedSeats.${seat}`]: userId },
                { $unset: { [`occupiedSeats.${seat}`]: "" } }
            )
        )
    )
}

export const createBooking = async (req, res) => {
    try {
        const userId = req.auth?.()?.userId || req.body.userId
        const { showId, selectedSeats } = req.body;

        if (!userId) {
            return res.json({ success: false, message: "User is required. Sign in first." })
        }
        if (!showId) {
            return res.json({ success: false, message: "showId and selectedSeats are required" })
        }

        const { seats: uniqueSeats, error: seatError } = normalizeSelectedSeats(selectedSeats)
        if (seatError) {
            return res.json({ success: false, message: seatError })
        }

        const existingUser = await User.findById(userId)
        if (!existingUser) {
            let name = req.body.userName
            let email = req.body.userEmail
            let image = req.body.userImage
            try {
                const clerkUser = await clerkClient.users.getUser(userId)
                const fullName = `${clerkUser.firstName || ''} ${clerkUser.lastName || ''}`.trim()
                name = name || fullName || clerkUser.username
                email = email || clerkUser.emailAddresses?.[0]?.emailAddress
                image = image || clerkUser.imageUrl
            } catch (error) {
                console.log('Clerk profile lookup skipped:', error.message)
            }
            const savedEmail = email || `${userId}@guest.local`
            await User.findByIdAndUpdate(
                userId,
                {
                    $setOnInsert: {
                        name: name || "Guest User",
                        email: savedEmail,
                        image: image || "https://via.placeholder.com/100",
                        role: 'user',
                    }
                },
                { upsert: true, returnDocument: "after" }
            )
        }

        const seatFilter = { _id: showId }
        const seatLock = {}
        uniqueSeats.forEach((seat) => {
            seatFilter[`occupiedSeats.${seat}`] = { $in: [null, false, ""] }
            seatLock[`occupiedSeats.${seat}`] = userId
        })

        const showData = await Show.findOneAndUpdate(
            seatFilter,
            { $set: seatLock },
            { returnDocument: "after" }
        )
        if (!showData) {
            const showExists = await Show.exists({ _id: showId })
            if (!showExists) {
                return res.json({ success: false, message: "Show not found" })
            }
            return res.json({ success: false, message: "Selected seats are already booked. Please choose another seat." })
        }

        let booking
        try {
            booking = await Booking.create({
                user: userId,
                show: showId,
                amount: showData.showPrice * uniqueSeats.length,
                bookedSeats: uniqueSeats
            })
        } catch (bookingError) {
            try {
                await rollbackSeatLocks(showId, uniqueSeats, userId)
            } catch (rollbackError) {
                console.log('Seat rollback failed:', rollbackError.message)
            }
            throw bookingError
        }

        try {
            await inngest.send({
                name: "app/checkpayment",
                data: { bookingId: booking._id.toString() }
            })
        } catch (error) {
            console.log('Inngest event skipped:', error.message)
        }

        res.json({ success: true, message: 'Booked successfully', booking })
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message })
    }
}

// Sandbox payment: no money moves. The frontend simulates the card/QR step,
// this only marks the booking as paid for its owner.
export const payBooking = async (req, res) => {
    try {
        const userId = req.auth?.()?.userId
        if (!userId) {
            return res.json({ success: false, message: "Sign in to pay for a booking" })
        }

        const { bookingId } = req.params
        const { method } = req.body
        if (!['card', 'alipay', 'wechat'].includes(method)) {
            return res.json({ success: false, message: "Unsupported payment method" })
        }

        const booking = await Booking.findById(bookingId)
        if (!booking) {
            return res.json({ success: false, message: "Booking not found. Unpaid bookings are released after 10 minutes." })
        }
        if (booking.user !== userId) {
            return res.json({ success: false, message: "This booking belongs to another account" })
        }
        if (booking.isRefunded) {
            return res.json({ success: false, message: "This booking was refunded and cannot be paid again" })
        }
        if (booking.isPaid) {
            return res.json({ success: true, message: "This booking is already paid", booking })
        }

        booking.isPaid = true
        booking.paymentMethod = method
        booking.paidAt = new Date()
        await booking.save()

        res.json({ success: true, message: "Payment successful", booking })
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message })
    }
}

export const getOccupiedSeats = async (req, res) => {
    try {
        const { showId } = req.params;
        const showData = await Show.findById(showId).select('occupiedSeats').lean()
        if (!showData) {
            return res.json({ success: false, message: "Show not found" })
        }

        const occupiedSeatsMap = showData.occupiedSeats || {}
        const occupiedSeats = Object.keys(occupiedSeatsMap).filter((seat) => Boolean(occupiedSeatsMap[seat]))

        res.json({ success: true, occupiedSeats })
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message })
    }
}
