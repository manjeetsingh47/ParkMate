
  import { useEffect, useState } from "react";
  import {
    Navigate,
    Link,
    Outlet,
    useNavigate,
    useOutletContext,
    useParams,
  } from "react-router-dom";

  import { freshBooking } from "../book/BookParts.jsx";
  import { DetailsView, SlotView, TicketView } from "../book/BookViews.jsx";
  import { processOnlinePayment } from "../services/paymentService.js";
  import {
    cancelBookingApi,
    createBookingApi,
    fetchSpotById,
  } from "../../api.js";
  import { getUserBookingStorageKey } from "../../services/userSession.js";
  import "../book/book.css";

  function readSavedBookings() {
    try {
      const STORAGE_KEY = getUserBookingStorageKey();
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveBooking(booking) {
    const STORAGE_KEY = getUserBookingStorageKey();
    const existing = readSavedBookings();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([booking, ...existing])
    );
  }

  function BookState({ spot }) {
    const [st, setSt] = useState(freshBooking);
    const set = (patch) => setSt((previous) => ({ ...previous, ...patch }));

    return <Outlet context={{ spot, st, set }} />;
  }

  export default function BookLayout() {
    const { id } = useParams();
    const [spot, setSpot] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
      let active = true;
      setLoading(true);
      setError("");

      fetchSpotById(id)
        .then((fetched) => {
          if (active) setSpot(fetched || null);
        })
        .catch((fetchError) => {
          if (active) {
            setSpot(null);
            setError(fetchError.message || "Could not load this parking location.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [id]);

    if (loading) {
      return (
        <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
          Loading parking spot details...
        </div>
      );
    }

    if (error) {
      return (
        <div className="panel empty" role="alert">
          <p>{error}</p>
          <Link to="/customer/find" className="btn btn-green">
            Back to parking
          </Link>
        </div>
      );
    }

    if (!spot) return <Navigate to="/customer/find" replace />;

    return <BookState key={spot.id || spot._id} spot={spot} />;
  }

  export function BookDetails() {
    const { spot, st } = useOutletContext();
    const navigate = useNavigate();

    return (
      <DetailsView
        spot={spot}
        st={st}
        onBack={() => navigate("/customer/find")}
        onReserve={() => navigate(`/customer/book/${spot.id}/slot`)}
      />
    );
  }

  export function BookSlot() {
    const { spot, st, set } = useOutletContext();
    const navigate = useNavigate();
    const [processing, setProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState("");

    async function confirmBooking() {
      if (processing) return;

      setPaymentError("");
      if (!spot._id) {
        setPaymentError("This parking location is not available for booking.");
        return;
      }

      const selectedSlots = st.slots || [];
      if (!selectedSlots.length) {
        setPaymentError("Please select at least one parking slot.");
        return;
      }

      const platesReady = selectedSlots.every(
        (slot) => (st.plates?.[slot] || "").replace(/\s/g, "").length >= 4
      );

      if (!platesReady) {
        setPaymentError("Please enter a valid vehicle number for every selected slot.");
        return;
      }

      const arrivalDate = new Date(st.arrival);

      if (Number.isNaN(arrivalDate.getTime()) || arrivalDate <= new Date()) {
        setPaymentError("Please select a future arrival date and time.");
        return;
      }

      const totalAmount =
        Number(spot.price) * Number(st.hours) * selectedSlots.length;

      if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
        setPaymentError("Unable to calculate the booking amount.");
        return;
      }

      const bookingId = `PM-${Date.now().toString().slice(-8)}`;
      const paymentMethod = st.paymentMethod || "pay_at_parking";

      setProcessing(true);

      try {
        let paymentDetails = {
          paymentStatus: "Pay at Parking",
          paymentId: null,
          paymentProvider: null,
        };
        let persistedBooking = null;
        const paymentMode = import.meta.env.VITE_PAYMENT_MODE || "mock";

        // Real Razorpay needs the booking to exist before create-order.
        if (
          spot._id &&
          paymentMethod === "online" &&
          paymentMode === "razorpay"
        ) {
          persistedBooking = await createBookingApi({
            spotId: spot._id,
            slots: selectedSlots,
            plates: st.plates,
            arrival: arrivalDate.toISOString(),
            hours: Number(st.hours),
            paymentMethod,
            paymentStatus: "Payment Pending",
          });
        }

        if (paymentMethod === "online") {
          const result = await processOnlinePayment({
            bookingId: persistedBooking?.id || bookingId,
            amount: totalAmount,
            customer: {
              name: "",
              email: "",
              phone: "",
            },
          });

          if (!result.success || result.status !== "paid") {
            setPaymentError(
              result.message || "Payment was not completed. Please try again."
            );
            if (persistedBooking?.id) {
              await cancelBookingApi(persistedBooking.id).catch(() => {});
            }
            setProcessing(false);
            return;
          }

          paymentDetails = {
            paymentStatus: "Payment Successful",
            paymentId: result.paymentId,
            paymentProvider: result.provider,
          };
        }

        const endDate = new Date(
          arrivalDate.getTime() + Number(st.hours) * 60 * 60 * 1000
        );

        const formatDate = (date) =>
          date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });

        const formatTime = (date) =>
          date.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          });

        const booking = {
          id: bookingId,
          spot: spot.name,
          photoUrl: spot.photoUrl || "",
          art: spot.art || "mall",
          address: spot.address || spot.area || "Address not available",
          location: spot.address || spot.area || "",
          vehicle: selectedSlots
            .map((slot) => st.plates[slot])
            .join(", "),
          slots: [...selectedSlots],
          plates: { ...st.plates },
          date: formatDate(arrivalDate),
          time: `${formatTime(arrivalDate)} - ${formatTime(endDate)}`,
          arrival: arrivalDate.toISOString(),
          hours: Number(st.hours),
          amount: totalAmount,
          status: "upcoming",
          paymentMethod,
          paymentStatus: paymentDetails.paymentStatus,
          paymentId: paymentDetails.paymentId,
          paymentProvider: paymentDetails.paymentProvider,
          code: st.code,
          createdAt: new Date().toISOString(),
        };

        if (!persistedBooking) {
          persistedBooking = await createBookingApi({
            spotId: spot._id,
            slots: selectedSlots,
            plates: st.plates,
            arrival: arrivalDate.toISOString(),
            hours: Number(st.hours),
            paymentMethod,
            paymentStatus: paymentDetails.paymentStatus,
            paymentId: paymentDetails.paymentId,
            paymentProvider: paymentDetails.paymentProvider,
          });
        }

        if (persistedBooking) {
          booking.id = persistedBooking.id;
          booking._id = persistedBooking._id;
          booking.backendSynced = true;
          booking.code = persistedBooking.code || booking.code;
          booking.status = persistedBooking.status || booking.status;
          booking.paymentStatus =
            persistedBooking.paymentStatus || booking.paymentStatus;
          saveBooking(booking);
        } else {
          throw new Error("The booking could not be saved to the database.");
        }

        set({
          bookingId: booking.id,
          code: booking.code,
          paymentStatus: paymentDetails.paymentStatus,
          paymentId: paymentDetails.paymentId,
          paymentProvider: paymentDetails.paymentProvider,
        });

        navigate(`/customer/book/${spot.id}/ticket`);
      } catch (error) {
        console.error("Booking/payment error:", error);
        setPaymentError(
          error.message || "Something went wrong. Please try again."
        );
      } finally {
        setProcessing(false);
      }
    }

    return (
      <div>
        <SlotView
          spot={spot}
          st={st}
          set={set}
          onBack={() => navigate(`/customer/book/${spot.id}`)}
          onConfirm={confirmBooking}
          processing={processing}
          paymentError={paymentError}
        />

        {paymentError && (
          <div
            role="alert"
            style={{
              maxWidth: "700px",
              margin: "12px auto",
              padding: "12px 16px",
              borderRadius: "10px",
              background: "#fff1f0",
              color: "#b42318",
              border: "1px solid #fecdca",
              fontSize: "14px",
            }}
          >
            {paymentError}
          </div>
        )}
      </div>
    );
  }

  export function BookTicket() {
    const { spot, st } = useOutletContext();
    const navigate = useNavigate();

    if (!st.slots.length || !st.bookingId) {
      return <Navigate to={`/customer/book/${spot.id}`} replace />;
    }

    return (
      <TicketView
        spot={spot}
        st={st}
        onBack={() => navigate(`/customer/book/${spot.id}/slot`)}
        onCancel={() => navigate("/customer/bookings")}
        onBookings={() => navigate("/customer/bookings")}
      />
    );
  }
