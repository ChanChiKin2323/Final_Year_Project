import { Inngest } from "inngest";
import User from "../models/User.js";
import Booking from "../models/Booking.js";
import Show from "../models/Show.js";
export const inngest = new Inngest({
    id: "movie-ticket-booking",
    isDev: true,
});

const userPayload = (data) => {
    const email = data.email_addresses[0].email_address
    return {
        _id: data.id,
        email,
        name: `${data.first_name || ""} ${data.last_name || ""}`.trim(),
        image: data.image_url,
        role: 'user',
    }
}

const syncUserCreation = inngest.createFunction(
    { id: "sync-user-from-clerk", triggers: { event: "clerk/user.created" } },
    async ({ event }) => {
        await User.create(userPayload(event.data))
    }
)

const syncUserUpdation = inngest.createFunction(
    { id: "update-user-from-clerk", triggers: { event: "clerk/user.updated" } },
    async ({ event }) => {
        const { id } = event.data
        const profile = userPayload(event.data)
        delete profile.role
        await User.findByIdAndUpdate(id, profile)
    }
)

const syncUserDeletion = inngest.createFunction(
    { id: "delete-user-with-clerk", triggers: { event: "clerk/user.deleted" } },
    async ({ event }) => {
        const { id } = event.data
        await User.findByIdAndDelete(id)
    }
)

const releaseSeatsAndDeleteBooking = inngest.createFunction(
    { id: "release-seats-delete-booking", triggers: { event: "app/checkpayment" } },
    async ({ event, step }) => {
        const tenMinutesLater = new Date(Date.now() + 10 * 60 * 1000);
        await step.sleepUntil("wait-for-10-minutes", tenMinutesLater);

        await step.run("check-payment-status", async () => {
            const booking = await Booking.findOneAndDelete({
                _id: event.data.bookingId,
                isPaid: { $ne: true },
                isRefunded: { $ne: true },
            })
            if (!booking) {
                return
            }

            const seats = [...new Set((booking.bookedSeats || []).filter((seat) => typeof seat === 'string' && seat.trim()))]
            if (seats.length > 0) {
                await Promise.all(
                    seats.map((seat) =>
                        Show.updateOne(
                            { _id: booking.show, [`occupiedSeats.${seat}`]: booking.user },
                            { $unset: { [`occupiedSeats.${seat}`]: "" } }
                        )
                    )
                )
            }
        })
    }
)

export const functions = [
    syncUserCreation,
    syncUserUpdation,
    syncUserDeletion,
    releaseSeatsAndDeleteBooking,
];
