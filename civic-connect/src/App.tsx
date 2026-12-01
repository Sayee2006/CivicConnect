import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";

import AuthInput from "./components/AuthInput";
import SocialButton from "./components/SocialButton";
import IntroAnimation from "./components/IntroAnimation";

import {
  auth,
  googleProvider,
  githubProvider,
} from "./lib/firebase";
import axios from "axios";
import api from "./api";

declare global {
  interface Window {
    L?: any;
  }
}


// TYPES


type Role = "citizen" | "municipal";

type Language = "english" | "hindi" | "marathi";

type Page =
  | "home"
  | "map"
  | "report"
  | "profile"
  | "complaints"
  | "complaint-details"
  | "facilities"
  | "updates"
  | "emergency"
  | "help-center"
  | "municipal-dashboard";

interface FormErrors {
  name?: string;
  identifier?: string;
  password?: string;
  confirmPassword?: string;
}


// Response returned by the FastAPI /validate-photo endpoint.
// The current backend returns these four fields (CLIP-based validation).
interface PhotoValidationResult {
  valid: boolean;
  category: string;
  score: number;
  detail: string;
}

interface Complaint {
  id: string;
  userId: string;
  category: string;
  title: string;
  location: string;
  description: string;
  date: string;
  createdAt?: string | null;
  status: "Submitted" | "In Progress" | "Completed";
  photo?: string | null;
  area?: string;
  latitude?: number | null;
  longitude?: number | null;
  resolutionDate?: string | null;
  progressDescription?: string | null;
  citizenName?: string | null;
  citizenEmail?: string | null;
  citizenPhone?: string | null;
}

interface MunicipalAnnouncement {
  announcement_id: number;
  title: string;
  description: string;
  date: string;
  area: string;
  status: string;
}

// TRANSLATIONS
const translations = {
  english: {
    welcome: "Welcome",
    continue: "Continue",
    next: "Next",
    skip: "Skip",
    chooseLanguage: "Choose Your Language",
    languageSubtitle: "Select your preferred language",
    home: "Home",
    map: "Map",
    report: "Report",
    profile: "Profile",
    reportIssue: "Report an Issue",
    myComplaints: "My Complaints",
    publicFacilities: "Public Facilities",
    municipalUpdates: "Municipal Updates",
    emergency: "Emergency Services",
    recentComplaints: "Recent Complaints",
    viewAll: "View All",
    location: "Pune, Maharashtra",
    noComplaints: "You haven't reported any issues yet.",
    startReporting: "Report your first issue",
    helpCenter: "Help Center",
    howCanWeHelp: "How can we help you?",
    selectIssue: "Select issue",
    subject: "Subject",
    describeProblem: "Describe your problem",
    submitRequest: "Submit Request",
    requestSubmitted: "Help request submitted",
    teamReviewMessage: "Our team will review your query and get back to you.",
    cantUploadPhoto: "Can't upload a photo",
    complaintNotSubmitting: "Complaint isn't submitting",
    loginProblem: "Login problem",
    locationProblem: "Location problem",
    complaintStatusProblem: "Complaint status problem",
    incorrectInformation: "Incorrect information",
    appGlitch: "App glitch",
    other: "Other",
    logout: "Sign Out",
    translate: "Language",
    chooseLocation: "Choose location",
    currentLocation: "Use current location",
    selectLocation: "Select a location",
    photoOptions: "Add a photo",
    takePhoto: "Take photo",
    chooseFromGallery: "Choose from gallery",
    helpCenterShort: "Help",
  },

  hindi: {
    welcome: "स्वागत है",
    continue: "जारी रखें",
    next: "अगला",
    skip: "छोड़ें",
    chooseLanguage: "अपनी भाषा चुनें",
    languageSubtitle: "अपनी पसंदीदा भाषा चुनें",
    home: "होम",
    map: "मानचित्र",
    report: "रिपोर्ट",
    profile: "प्रोफ़ाइल",
    reportIssue: "समस्या रिपोर्ट करें",
    myComplaints: "मेरी शिकायतें",
    publicFacilities: "सार्वजनिक सुविधाएँ",
    municipalUpdates: "नगरपालिका अपडेट",
    emergency: "आपातकालीन सेवाएँ",
    recentComplaints: "हाल की शिकायतें",
    viewAll: "सभी देखें",
    location: "पुणे, महाराष्ट्र",
    noComplaints: "आपने अभी तक कोई समस्या रिपोर्ट नहीं की है।",
    startReporting: "पहली समस्या रिपोर्ट करें",
    helpCenter: "सहायता केंद्र",
    howCanWeHelp: "हम आपकी कैसे मदद कर सकते हैं?",
    selectIssue: "समस्या चुनें",
    subject: "विषय",
    describeProblem: "अपनी समस्या बताएं",
    submitRequest: "अनुरोध भेजें",
    requestSubmitted: "सहायता अनुरोध भेजा गया",
    teamReviewMessage: "हमारी टीम आपके प्रश्न की समीक्षा करेगी और आपसे संपर्क करेगी।",
    cantUploadPhoto: "फोटो अपलोड नहीं हो रही",
    complaintNotSubmitting: "शिकायत सबमिट नहीं हो रही",
    loginProblem: "लॉगिन समस्या",
    locationProblem: "लोकेशन समस्या",
    complaintStatusProblem: "शिकायत स्थिति की समस्या",
    incorrectInformation: "गलत जानकारी",
    appGlitch: "ऐप समस्या",
    other: "अन्य",
    logout: "साइन आउट",
    translate: "भाषा",
    chooseLocation: "स्थान चुनें",
    currentLocation: "वर्तमान स्थान का उपयोग करें",
    selectLocation: "स्थान चुनें",
    photoOptions: "फोटो जोड़ें",
    takePhoto: "फोटो लें",
    chooseFromGallery: "गैलरी से चुनें",
    helpCenterShort: "मदद",
  },

  marathi: {
    welcome: "स्वागत आहे",
    continue: "पुढे जा",
    next: "पुढे",
    skip: "वगळा",
    chooseLanguage: "तुमची भाषा निवडा",
    languageSubtitle: "तुमची पसंतीची भाषा निवडा",
    home: "मुख्यपृष्ठ",
    map: "नकाशा",
    report: "तक्रार",
    profile: "प्रोफाइल",
    reportIssue: "समस्या नोंदवा",
    myComplaints: "माझ्या तक्रारी",
    publicFacilities: "सार्वजनिक सुविधा",
    municipalUpdates: "महापालिका अपडेट्स",
    emergency: "आपत्कालीन सेवा",
    recentComplaints: "अलीकडील तक्रारी",
    viewAll: "सर्व पहा",
    location: "पुणे, महाराष्ट्र",
    noComplaints: "तुम्ही अद्याप कोणतीही समस्या नोंदवलेली नाही.",
    startReporting: "पहिली समस्या नोंदवा",
    helpCenter: "मदत केंद्र",
    howCanWeHelp: "आम्ही तुमची कशी मदत करू शकतो?",
    selectIssue: "समस्या निवडा",
    subject: "विषय",
    describeProblem: "तुमची समस्या लिहा",
    submitRequest: "विनंती पाठवा",
    requestSubmitted: "मदतीची विनंती पाठवली",
    teamReviewMessage: "आमची टीम तुमच्या प्रश्नाचे परीक्षण करून तुमच्याशी संपर्क करेल.",
    cantUploadPhoto: "फोटो अपलोड होत नाही",
    complaintNotSubmitting: "तक्रार सबमिट होत नाही",
    loginProblem: "लॉगिन समस्या",
    locationProblem: "लोकेशन समस्या",
    complaintStatusProblem: "तक्रारीच्या स्थितीची समस्या",
    incorrectInformation: "चुकीची माहिती",
    appGlitch: "अॅप समस्या",
    other: "इतर",
    logout: "साइन आउट",
    translate: "भाषा",
    chooseLocation: "स्थान निवडा",
    currentLocation: "सध्याचे स्थान वापरा",
    selectLocation: "स्थान निवडा",
    photoOptions: "फोटो जोडा",
    takePhoto: "फोटो काढा",
    chooseFromGallery: "गॅलरीमधून निवडा",
    helpCenterShort: "मदत",
  },
};



// APP
function App() {

  // INTRO ANIMATION
  

  const [showIntroAnimation, setShowIntroAnimation] =
    useState(true);


 
  // AUTH
  

  const [user, setUser] = useState<any>(null);

  const [authChecking, setAuthChecking] =
    useState(true);

  const [isAuthenticated, setIsAuthenticated] =
    useState(false);

  const [role, setRole] = useState<Role>("citizen");

  const [authScreen, setAuthScreen] =
    useState<"login" | "signup">("login");


  
  // AUTH FORM
 

  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [errors, setErrors] =
    useState<FormErrors>({});

  const [authMessage, setAuthMessage] =
    useState("");

  const [loading, setLoading] =
    useState(false);

    // ONBOARDING
 const [onboardingStep, setOnboardingStep] =
    useState(0);

  const [showOnboarding, setShowOnboarding] =
    useState(false);

  const [showLanguageSelection, setShowLanguageSelection] =
    useState(false);

  // LANGUAGE
  

  const [language, setLanguage] =
    useState<Language>("english");

  // APPLICATION

  const [activePage, setActivePage] =
    useState<Page>("home");

  const [selectedComplaint, setSelectedComplaint] =
    useState<Complaint | null>(null);

  // USER COMPLAINTS


  const [complaints, setComplaints] =
    useState<Complaint[]>([]);

  const [postgresUserId, setPostgresUserId] =
    useState<number | null>(null);

  const [locationPermission, setLocationPermission] =
    useState<"unknown" | "granted" | "denied">("unknown");

  const [userLocation, setUserLocation] =
    useState<{ latitude: number; longitude: number } | null>(null);

  const [showLocationPrompt, setShowLocationPrompt] =
    useState(false);

  const [nearbyComplaints, setNearbyComplaints] =
    useState<Complaint[]>([]);

  const [reportValidationMessage, setReportValidationMessage] =
    useState("");
  const [photoAnalysis, setPhotoAnalysis] =
    useState<PhotoValidationResult | null>(null);
 


  
  // REPORT FORM
  

  const [reportCategory, setReportCategory] =
    useState("Garbage");

  const [reportDescription, setReportDescription] =
    useState("");

  const [reportLocation, setReportLocation] =
    useState("");

  const [reportImage, setReportImage] =
    useState<File | null>(null);

    const [municipalComplaints, setMunicipalComplaints] = useState<Complaint[]>([]);
    const [municipalLoading, setMunicipalLoading] = useState(false);
    const [announcements, setAnnouncements] = useState<MunicipalAnnouncement[]>([]);
    const [municipalTheme, setMunicipalTheme] = useState<"light" | "soft">("light");

  
  // FIREBASE AUTH LISTENER
  useEffect(() => {

    const unsubscribe =
      onAuthStateChanged(
        auth,
        async (currentUser) =>  {

          setUser(currentUser);

          if (!currentUser) {

            setIsAuthenticated(false);
            setAuthChecking(false);

            return;
          }


          // ----------------------------------------------
          // USER IS LOGGED IN
          // ----------------------------------------------

          setIsAuthenticated(true);


          // ----------------------------------------------
          // ROLE IS USER SPECIFIC
          // ----------------------------------------------

          const savedRole =
            localStorage.getItem(
              `civicconnect-role-${currentUser.uid}`
            ) || localStorage.getItem("civicconnect-pending-role");

          const userRole: Role =
            savedRole === "municipal"
              ? "municipal"
              : "citizen";

          setRole(userRole);

          // If the role was selected on the login screen before Firebase
          // authenticated the user, save it against this Firebase account.
          if (savedRole) {
            localStorage.setItem(
              `civicconnect-role-${currentUser.uid}`,
              userRole
            );
            localStorage.removeItem("civicconnect-pending-role");
          }


          // ----------------------------------------------
          // LANGUAGE IS USER SPECIFIC
          // ----------------------------------------------

          const savedLanguage =
            localStorage.getItem(
              `civicconnect-language-${currentUser.uid}`
            ) as Language | null;

          if (
            savedLanguage === "english" ||
            savedLanguage === "hindi" ||
            savedLanguage === "marathi"
          ) {

            setLanguage(savedLanguage);

          }


          // ==========================================================
          // SYNC FIREBASE USER + LOAD USER COMPLAINTS
          // ==========================================================

          try {
            const syncResponse = await api.post(
              "/users/sync",
              {
                firebase_uid: currentUser.uid,
                email: currentUser.email || "",
                name: currentUser.displayName || "Citizen",
                phone: currentUser.phoneNumber || "",
              }
            );

            const databaseUserId = Number(syncResponse.data.user_id);
            setPostgresUserId(databaseUserId);
            localStorage.setItem(
              `civicconnect-postgres-user-${currentUser.uid}`,
              String(databaseUserId)
            );

            const response = await api.get(
              `/complaints/user/${databaseUserId}`
            );

            const databaseComplaints: Complaint[] =
              response.data.map((item: any) => ({
                id: String(item.complaint_id),
                userId: String(item.user_id),
                category: item.complaint_type,
                title: `${item.complaint_type} issue`,
                location: item.location,
                description: item.description,
                date: new Date(item.date_raised).toLocaleString(),
                status: (item.status === "Pending" ? "Submitted" : item.status) as Complaint["status"],
                photo: item.photo,
                area: item.area,
                latitude: item.latitude,
                longitude: item.longitude,
                resolutionDate: item.resolution_date,
                progressDescription: item.action_taken ?? item.progress_description ?? "",
              }));

            setComplaints(databaseComplaints);
          } catch (error) {
            console.error("Failed to sync/load user data:", error);
            setComplaints([]);
          }

// ----------------------------------------------
          // ONBOARDING
          // ----------------------------------------------

          const onboardingCompleted =
            localStorage.getItem(
              `civicconnect-onboarding-${currentUser.uid}`
            );

          if (!onboardingCompleted) {

            setOnboardingStep(0);
            setShowOnboarding(true);
            setShowLanguageSelection(false);

          } else {

            setShowOnboarding(false);

            const savedLanguage =
              localStorage.getItem(
                `civicconnect-language-${currentUser.uid}`
              );

            if (!savedLanguage) {

              setShowLanguageSelection(true);

            } else {

              setShowLanguageSelection(false);

            }

          }


          const savedLocationPermission = localStorage.getItem(
            `civicconnect-location-permission-${currentUser.uid}`
          );

          if (savedLocationPermission === "granted") {
            setLocationPermission("granted");
            navigator.geolocation?.getCurrentPosition(
              (position) => {
                setUserLocation({
                  latitude: position.coords.latitude,
                  longitude: position.coords.longitude,
                });
              },
              () => setLocationPermission("denied")
            );
          } else if (savedLocationPermission === "denied") {
            setLocationPermission("denied");
          } else if (userRole === "citizen") {
            setShowLocationPrompt(true);
          }

          setActivePage(
            userRole === "municipal"
              ? "municipal-dashboard"
              : "home"
          );

          setAuthChecking(false);

        }
      );


    return () => unsubscribe();

  }, []);


  // ==========================================================
  // SAVE COMPLAINTS FOR CURRENT USER
  // ==========================================================

  useEffect(() => {

    if (!user) return;

    localStorage.setItem(
      `civicconnect-complaints-${user.uid}`,
      JSON.stringify(complaints)
    );

  }, [complaints, user]);


  // ==========================================================
  // HELPERS
  // ==========================================================

  const t = translations[language];

  useEffect(() => {
    const savedTheme = localStorage.getItem("civicconnect-municipal-theme");
    if (savedTheme === "soft" || savedTheme === "light") {
      setMunicipalTheme(savedTheme);
    }
  }, []);


  const isEmail = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      value
    );


  const isPhone = (value: string) =>
    /^[6-9]\d{9}$/.test(value);


  const saveRole = (newRole: Role) => {

    setRole(newRole);

    if (user) {

      localStorage.setItem(
        `civicconnect-role-${user.uid}`,
        newRole
      );

      setActivePage(
        newRole === "municipal"
          ? "municipal-dashboard"
          : "home"
      );

    } else {

      // Login screen role selection happens before Firebase creates the
      // authenticated user, so keep it temporarily until sign-in completes.
      localStorage.setItem(
        "civicconnect-pending-role",
        newRole
      );

    }

  };


  // ==========================================================
  // LOCATION
  // ==========================================================

  const enableLocation = () => {
    if (!user || !navigator.geolocation) {
      setLocationPermission("denied");
      setShowLocationPrompt(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setUserLocation(coords);
        setReportLocation("Current location");
        setLocationPermission("granted");
        setShowLocationPrompt(false);
        localStorage.setItem(
          `civicconnect-location-permission-${user.uid}`,
          "granted"
        );
      },
      () => {
        setLocationPermission("denied");
        setShowLocationPrompt(false);
        localStorage.setItem(
          `civicconnect-location-permission-${user.uid}`,
          "denied"
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const disableLocation = () => {
    setUserLocation(null);
    setLocationPermission("denied");
    setShowLocationPrompt(false);
    if (user) {
      localStorage.setItem(
        `civicconnect-location-permission-${user.uid}`,
        "denied"
      );
    }
  };

  const loadNearbyComplaints = async (coords = userLocation) => {
    if (!coords) return;
    try {
      const response = await axios.get(
  "https://civicconnect-uasb.onrender.com/complaints/nearby",
  {
    params: {
      latitude: coords.latitude,
      longitude: coords.longitude,
      radius_km: 1
    }
  }
); 
      setNearbyComplaints(
        response.data.map((item: any) => ({
          id: String(item.complaint_id),
          userId: String(item.user_id),
          category: item.complaint_type,
          title: `${item.complaint_type} issue`,
          location: item.location,
          description: item.description,
          date: new Date(item.date_raised).toLocaleString(),
          status: (item.status === "Pending" ? "Submitted" : item.status) as Complaint["status"],
          photo: item.photo,
          area: item.area,
          latitude: item.latitude,
          longitude: item.longitude,
          resolutionDate: item.resolution_date,
          progressDescription: item.action_taken ?? item.progress_description ?? "",
        }))
      );
    } catch (error) {
      console.error("Failed to load nearby complaints:", error);
    }
  };

  useEffect(() => {
    if (userLocation) loadNearbyComplaints(userLocation);
  }, [userLocation]);

  // ==========================================================
  // LANGUAGE SELECTION
  // ==========================================================

  const selectLanguage = (
    selectedLanguage: Language
  ) => {

    setLanguage(selectedLanguage);

    if (user) {

      localStorage.setItem(
        `civicconnect-language-${user.uid}`,
        selectedLanguage
      );

      localStorage.setItem(
        `civicconnect-onboarding-${user.uid}`,
        "completed"
      );

    }

    setShowLanguageSelection(false);
    setShowOnboarding(false);

    if (role === "citizen" && locationPermission === "unknown") {
      setShowLocationPrompt(true);
    }

    setActivePage(
      role === "municipal"
        ? "municipal-dashboard"
        : "home"
    );

  };




  // ==========================================================
  // ONBOARDING NEXT
  // ==========================================================

  const handleOnboardingNext = () => {

    if (onboardingStep < 2) {

      setOnboardingStep(
        onboardingStep + 1
      );

    } else {

      setShowOnboarding(false);
      setShowLanguageSelection(true);

    }

  };


  // ==========================================================
  // ONBOARDING SKIP
  // ==========================================================

  const handleOnboardingSkip = () => {

    setShowOnboarding(false);
    setShowLanguageSelection(true);

  };


  // ==========================================================
  // LOGIN VALIDATION
  // ==========================================================

  const validateLogin = () => {

    const newErrors: FormErrors = {};

    if (!identifier.trim()) {

      newErrors.identifier =
        "Please enter your email or phone number.";

    } else if (
      !isEmail(identifier.trim()) &&
      !isPhone(identifier.trim())
    ) {

      newErrors.identifier =
        "Enter a valid email or phone number.";

    }


    if (!password) {

      newErrors.password =
        "Please enter your password.";

    }


    setErrors(newErrors);

    return (
      Object.keys(newErrors).length === 0
    );

  };


  // ==========================================================
  // SIGNUP VALIDATION
  // ==========================================================

  const validateSignup = () => {

    const newErrors: FormErrors = {};

    if (!name.trim()) {

      newErrors.name =
        "Please enter your name.";

    }


    if (!identifier.trim()) {

      newErrors.identifier =
        "Please enter your email.";

    } else if (
      !isEmail(identifier.trim()) &&
      !isPhone(identifier.trim())
    ) {

      newErrors.identifier =
        "Enter a valid email or phone number.";

    }


    if (!password) {

      newErrors.password =
        "Please create a password.";

    } else if (password.length < 6) {

      newErrors.password =
        "Password must contain at least 6 characters.";

    }


    if (password !== confirmPassword) {

      newErrors.confirmPassword =
        "Passwords do not match.";

    }


    setErrors(newErrors);

    return (
      Object.keys(newErrors).length === 0
    );

  };


  // ==========================================================
  // LOGIN
  // ==========================================================

  const handleLogin = async () => {

    setErrors({});
    setAuthMessage("");

    if (!validateLogin()) return;


    if (isPhone(identifier.trim())) {

      setAuthMessage(
        "Phone OTP authentication will be connected next."
      );

      return;

    }


    try {

      setLoading(true);

      const result =
        await signInWithEmailAndPassword(
          auth,
          identifier.trim(),
          password
        );

      setUser(result.user);
      setIsAuthenticated(true);

      saveRole(role);

    } catch (error: any) {

      console.error(error);

      setErrors({
        identifier:
          "Invalid email or password.",
      });

    } finally {

      setLoading(false);

    }

  };


  // ==========================================================
  // SIGNUP
  // ==========================================================

  const handleSignup = async () => {

    setErrors({});
    setAuthMessage("");

    if (!validateSignup()) return;


    if (isPhone(identifier.trim())) {

      setAuthMessage(
        "Phone OTP authentication will be connected next."
      );

      return;

    }


    try {

      setLoading(true);

      const result =
        await createUserWithEmailAndPassword(
          auth,
          identifier.trim(),
          password
        );


      await updateProfile(
        result.user,
        {
          displayName: name.trim(),
        }
      );


      setUser(result.user);
      setIsAuthenticated(true);

      saveRole(role);

    } catch (error: any) {

      console.error(error);

      setErrors({
        identifier:
          error?.code ===
          "auth/email-already-in-use"
            ? "An account already exists with this email."
            : "Unable to create account.",
      });

    } finally {

      setLoading(false);

    }

  };


  // ==========================================================
  // GOOGLE
  // ==========================================================

  const handleGoogleLogin = async () => {

    try {

      setLoading(true);

      const result =
        await signInWithPopup(
          auth,
          googleProvider
        );

      setUser(result.user);
      setIsAuthenticated(true);

      saveRole(role);

    } catch (error) {

      console.error(error);

      setAuthMessage(
        "Google login could not be completed."
      );

    } finally {

      setLoading(false);

    }

  };


  // ==========================================================
  // GITHUB
  // ==========================================================

  const handleGithubLogin = async () => {

    try {

      setLoading(true);

      const result =
        await signInWithPopup(
          auth,
          githubProvider
        );

      setUser(result.user);
      setIsAuthenticated(true);

      saveRole(role);

    } catch (error) {

      console.error(error);

      setAuthMessage(
        "GitHub login could not be completed."
      );

    } finally {

      setLoading(false);

    }

  };


  // ==========================================================
  // FORGOT PASSWORD
  // ==========================================================

  const handleForgotPassword =
    async () => {

      if (!isEmail(identifier.trim())) {

        setErrors({
          identifier:
            "Enter your email address first.",
        });

        return;

      }


      try {

        await sendPasswordResetEmail(
          auth,
          identifier.trim()
        );

        setAuthMessage(
          "Password reset email sent."
        );

      } catch {

        setAuthMessage(
          "Unable to send password reset email."
        );

      }

    };


  // ==========================================================
  // LOGOUT
  // ==========================================================

  const handleLogout = async () => {

    await signOut(auth);

    setUser(null);
    setIsAuthenticated(false);

    setAuthScreen("login");

    setIdentifier("");
    setPassword("");

    setActivePage("home");

  };


  // ==========================================================
  // NAVIGATION
  // ==========================================================

  const navigate = (page: Page) => {

    setActivePage(page);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  };


  // ==========================================================
  // SUBMIT COMPLAINT
  // ==========================================================

  const validateSelectedPhoto = async (file: File | null): Promise<boolean> => {
    if (!file) {
      setPhotoAnalysis(null);
      setReportValidationMessage("Please take or select a photo of the civic issue.");
      return false;
    }

    try {
      setLoading(true);
      setPhotoAnalysis(null);
      setReportValidationMessage("AI is checking whether the photo matches the selected complaint category...");

      const form = new FormData();
      form.append("category", reportCategory.toLowerCase());
      form.append("file", file);

      const response = await api.post<PhotoValidationResult>("/validate-photo", form);
      const result = response.data;
      const valid = result?.valid === true;

      setPhotoAnalysis({
        valid,
        category: result?.category || reportCategory.toLowerCase(),
        score: Number(result?.score ?? 0),
        detail: result?.detail || (valid ? "Photo accepted." : "The photo does not match the selected category."),
      });

      setReportValidationMessage(
        valid
          ? `Photo accepted for ${reportCategory.toLowerCase()}.`
          : (result?.detail || `This photo does not clearly show a ${reportCategory.toLowerCase()} issue. Please choose another photo.`)
      );

      if (!valid) setReportImage(null);
      return valid;
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Photo validation failed. Please try again.";
      setPhotoAnalysis(null);
      setReportValidationMessage(message);
      setReportImage(null);
      return false;
    } finally {
      setLoading(false);
    }
  };

 const submitComplaint = async () => {
  if (!user) return;

  if (!reportDescription.trim()) {
    return;
  }

  if (!reportImage) {
    setAuthMessage(
      "Please take or select a photo showing the civic issue before submitting."
    );
    return;
  }

  const photoIsValid = await validateSelectedPhoto(reportImage);
  if (!photoIsValid) {
    setAuthMessage("Photo rejected. Please use a clear photo of the selected civic issue.");
    return;
  }

  if (!postgresUserId) {
    setAuthMessage("Your account is still syncing with the database. Please try again in a moment.");
    return;
  }

  try {
    setLoading(true);
    setAuthMessage("");

    // ------------------------------------------------
    // 1. UPLOAD IMAGE TO FASTAPI
    // ------------------------------------------------

    const imageFormData = new FormData();

    imageFormData.append("file", reportImage);
    imageFormData.append("category", reportCategory);

    const imageResponse = await api.post(
      "/upload-image",
      imageFormData
    );

    const imageUrl =
      imageResponse.data.url;

    console.log(
      "Image uploaded:",
      imageUrl
    );

    // ------------------------------------------------
    // 2. SAVE COMPLAINT TO POSTGRESQL
    // ------------------------------------------------

    /*
     * Temporary PostgreSQL user ID.
     * We will later map Firebase UID
     * automatically to the users table.
     */

    const postgresUserIdForComplaint = postgresUserId;

    const response = await api.post(
      "/complaints",
      {
        user_id: postgresUserIdForComplaint,

        complaint_type:
          reportCategory,

        description:
          reportDescription,

        photo:
          imageUrl,

        area:
          reportLocation.trim() || "Not specified",

        location:
          reportLocation.trim() || "Not specified",
        latitude: userLocation?.latitude ?? null,
        longitude: userLocation?.longitude ?? null
      }
    );

    console.log(
      "Complaint saved:",
      response.data
    );

    // ------------------------------------------------
    // 3. CONVERT DATABASE RESPONSE
    // ------------------------------------------------

    const savedComplaint: Complaint = {
      id: String(
        response.data.complaint_id
      ),

      userId: String(
        response.data.user_id
      ),

      category:
        response.data.complaint_type,

      title:
        `${response.data.complaint_type} issue`,

      location:
        response.data.location,

      description:
        response.data.description,

      date: response.data.date_raised
        ? new Date(response.data.date_raised).toLocaleString()
        : new Date().toLocaleString(),
      createdAt: response.data.date_raised || new Date().toISOString(),

      status: (response.data.status === "Pending" ? "Submitted" : response.data.status) as Complaint["status"],
      photo: response.data.photo || imageUrl,
      area: response.data.area,
      latitude: response.data.latitude ?? null,
      longitude: response.data.longitude ?? null,
      resolutionDate: response.data.resolution_date ?? null,
      progressDescription: response.data.action_taken ?? "",
    };

    // ------------------------------------------------
    // 4. UPDATE UI
    // ------------------------------------------------

    setComplaints(
      previous => [
        savedComplaint,
        ...previous
      ]
    );

    setSelectedComplaint(
      savedComplaint
    );

    // ------------------------------------------------
    // 5. CLEAR FORM
    // ------------------------------------------------

    setReportDescription("");
    setReportImage(null);

    // ------------------------------------------------
    // 6. OPEN COMPLAINT DETAILS
    // ------------------------------------------------

    navigate(
      "complaint-details"
    );

  } catch (error: any) {

    console.error(
      "Complaint submission failed:",
      error
    );

    const message =
      error?.response?.data?.detail ||
      "Unable to submit complaint. Please try again.";

    setAuthMessage(
      message
    );

  } finally {

    setLoading(false);

  }
};

const loadMunicipalComplaints = async () => {
  try {
    setMunicipalLoading(true);

    const response = await api.get(
      "/complaints"
    );

    const databaseComplaints: Complaint[] = response.data.map(
      (item: any) => ({
        id: String(item.complaint_id),
        userId: String(item.user_id),
        category: item.complaint_type,
        title: `${item.complaint_type} issue`,
        location: item.location,
        description: item.description,
        date: new Date(item.date_raised).toLocaleString(),
        createdAt: item.date_raised || null,
        status: (item.status === "Pending" ? "Submitted" : item.status) as Complaint["status"],
        photo: item.photo,
        area: item.area,
        latitude: item.latitude,
        longitude: item.longitude,
        resolutionDate: item.resolution_date,
        progressDescription: item.action_taken ?? item.progress_description ?? "",
        citizenName: item.citizen_name,
        citizenEmail: item.citizen_email,
        citizenPhone: item.citizen_phone,
      })
    );

    setMunicipalComplaints(databaseComplaints);
  } catch (error) {
    console.error("Failed to load municipal complaints:", error);
  } finally {
    setMunicipalLoading(false);
  }
};

const loadAnnouncements = async () => {
  try {
    const response = await api.get(
      "/announcements"
    );
    setAnnouncements(
      response.data.map((item: any) => ({
        announcement_id: item.announcement_id,
        title: item.title,
        description: item.description,
        date: new Date(item.date).toLocaleString(),
        area: item.area || "",
        status: item.status || "Published",
      }))
    );
  } catch (error) {
    console.error("Failed to load announcements:", error);
  }
};

const updateComplaintStatus = async (
  complaintId: string,
  newStatus: "Submitted" | "In Progress" | "Completed",
  progressDescription = ""
) => {
  try {
    const response = await api.patch(
      `/complaints/${complaintId}`,
      {
        status: newStatus,
        action_taken: progressDescription,
      }
    );

    const updated = response.data;

    setMunicipalComplaints(previous =>
      previous.map(complaint =>
        complaint.id === complaintId
          ? {
              ...complaint,
              status: newStatus,
              progressDescription:
                updated.action_taken ?? updated.progress_description ?? progressDescription,
              resolutionDate: updated.resolution_date ?? complaint.resolutionDate,
            }
          : complaint
      )
    );

    setComplaints(previous =>
      previous.map(complaint =>
        complaint.id === complaintId
          ? {
              ...complaint,
              status: newStatus,
              progressDescription:
                updated.action_taken ?? updated.progress_description ?? progressDescription,
              resolutionDate: updated.resolution_date ?? complaint.resolutionDate,
            }
          : complaint
      )
    );
  } catch (error) {
    console.error("Failed to update complaint status:", error);
  }
};

const createAnnouncement = async (
  title: string,
  description: string,
  area: string
) => {
  try {
    // Save the update in PostgreSQL and associate it with the signed-in
    // municipal Firebase account when the backend schema supports it.
    await api.post("/announcements", {
      title,
      description,
      area,
      firebase_uid: user?.uid ?? null,
    });
    await loadAnnouncements();
  } catch (error) {
    console.error("Failed to create announcement:", error);
    throw error;
  }
};

const editAnnouncement = async (
  announcementId: number,
  title: string,
  description: string,
  area: string
) => {
  try {
    await api.patch(
      `/announcements/${announcementId}`,
      { title, description, area }
    );
    await loadAnnouncements();
  } catch (error) {
    console.error("Failed to edit announcement:", error);
    throw error;
  }
};

const deleteAnnouncement = async (announcementId: number) => {
  try {
    await api.delete(
      `/announcements/${announcementId}`
    );
    await loadAnnouncements();
  } catch (error) {
    console.error("Failed to delete announcement:", error);
    throw error;
  }
};

useEffect(() => {
  if (role !== "municipal" || activePage !== "municipal-dashboard") return;

  void loadMunicipalComplaints();
  void loadAnnouncements();

  // Citizen complaints are stored in PostgreSQL; refresh the shared list while
  // the authority dashboard is open so submissions from another session appear.
  const refreshId = window.setInterval(() => {
    void loadMunicipalComplaints();
  }, 5000);

  const refreshOnFocus = () => void loadMunicipalComplaints();
  window.addEventListener("focus", refreshOnFocus);

  return () => {
    window.clearInterval(refreshId);
    window.removeEventListener("focus", refreshOnFocus);
  };
}, [role, activePage]);

// Keep the citizen's list synchronized with the same PostgreSQL records that
// the municipal dashboard reads. This also brings officer status/action notes
// back to the citizen view without requiring a logout/login.
useEffect(() => {
  if (role !== "citizen" || !isAuthenticated || !postgresUserId) return;

  let cancelled = false;
  const refreshCitizenComplaints = async () => {
    try {
      const response = await api.get(
        `/complaints/user/${postgresUserId}`
      );
      if (cancelled) return;

      const databaseComplaints: Complaint[] = response.data.map((item: any) => ({
        id: String(item.complaint_id),
        userId: String(item.user_id),
        category: item.complaint_type,
        title: `${item.complaint_type} issue`,
        location: item.location,
        description: item.description,
        date: item.date_raised ? new Date(item.date_raised).toLocaleString() : "",
        createdAt: item.date_raised || null,
        status: (item.status === "Pending" ? "Submitted" : item.status) as Complaint["status"],
        photo: item.photo,
        area: item.area,
        latitude: item.latitude,
        longitude: item.longitude,
        resolutionDate: item.resolution_date ?? null,
        progressDescription: item.action_taken ?? item.progress_description ?? "",
      }));

      setComplaints(databaseComplaints);
      setSelectedComplaint((current) => {
        if (!current) return current;
        return databaseComplaints.find((item) => item.id === current.id) || current;
      });
    } catch (error) {
      console.error("Failed to refresh citizen complaints:", error);
    }
  };

  void refreshCitizenComplaints();
  const refreshId = window.setInterval(() => void refreshCitizenComplaints(), 7000);
  const refreshOnFocus = () => void refreshCitizenComplaints();
  window.addEventListener("focus", refreshOnFocus);

  return () => {
    cancelled = true;
    window.clearInterval(refreshId);
    window.removeEventListener("focus", refreshOnFocus);
  };
}, [role, isAuthenticated, postgresUserId]);

// Citizen Updates page: read the same PostgreSQL announcement feed as the
// municipal dashboard. Refresh on entry, while the page is open, and on focus
// so updates published in another browser/session appear without re-login.
useEffect(() => {
  if (role !== "citizen" || !isAuthenticated || activePage !== "updates") {
    return;
  }

  let cancelled = false;

  const refreshCitizenAnnouncements = async () => {
    try {
      const response = await api.get(
        "/announcements",
        { headers: { "Cache-Control": "no-cache" } }
      );

      if (cancelled) return;

      const rows = Array.isArray(response.data) ? response.data : [];
      setAnnouncements(
        rows
          .filter((item: any) => String(item.status || "Published").toLowerCase() !== "deleted")
          .map((item: any) => ({
            announcement_id: Number(item.announcement_id),
            title: String(item.title || "Untitled update"),
            description: String(item.description || ""),
            date: item.date ? new Date(item.date).toLocaleString() : "",
            area: String(item.area || ""),
            status: String(item.status || "Published"),
          }))
      );
    } catch (error) {
      console.error("Failed to refresh citizen municipal updates:", error);
    }
  };

  void refreshCitizenAnnouncements();
  const refreshId = window.setInterval(() => {
    void refreshCitizenAnnouncements();
  }, 5000);
  const refreshOnFocus = () => void refreshCitizenAnnouncements();
  window.addEventListener("focus", refreshOnFocus);

  return () => {
    cancelled = true;
    window.clearInterval(refreshId);
    window.removeEventListener("focus", refreshOnFocus);
  };
}, [role, isAuthenticated, activePage]);

  // ==========================================================
  // LOADING
  // ==========================================================

  if (authChecking) {

    return (

      <div className="flex min-h-screen items-center justify-center bg-[#f7f8e9]">

        <div className="text-center">

          <img
            src="/civicconnect-logo.png"
            alt="CivicConnect"
            className="mx-auto h-14 w-14 object-contain"
          />

          <div className="mx-auto mt-4 h-7 w-7 animate-spin rounded-full border-2 border-[#dce5df] border-t-[#45697b]" />

          <p className="mt-3 text-sm text-[#78939d]">
            Loading CivicConnect...
          </p>

        </div>

      </div>

    );

  }


  // ==========================================================
  // LOGIN
  // ==========================================================

  if (!isAuthenticated) {

    return (

      <div className="min-h-screen bg-[#f7f8e9]">

        {showIntroAnimation && (
          <IntroAnimation
            onComplete={() =>
              setShowIntroAnimation(false)
            }
          />
        )}


        <main className="flex min-h-screen items-center justify-center px-5 py-8">

          <div className="w-full max-w-[680px]">

            {/* BRAND */}

            <div className="mb-6 flex flex-col items-center text-center">

              <img
                src="/civicconnect-logo.png"
                alt="CivicConnect"
                className="h-14 w-14 object-contain"
              />

              <h1 className="mt-2 font-['Playfair_Display'] text-3xl font-bold text-[#45697b] sm:text-4xl">

                Civic
                <span className="text-[#6e927e]">
                  Connect
                </span>

              </h1>

              <p className="mt-1 text-xs font-semibold tracking-[0.16em] text-[#78939d]">
                CONNECTING CITIZENS WITH THEIR CITY
              </p>

            </div>


            {/* CARD */}

            <div className="rounded-[32px] border border-[#e0e6df] bg-white/90 p-6 shadow-[0_20px_60px_rgba(69,105,123,0.10)] backdrop-blur-sm sm:p-9">

              <div className="mb-7 text-center">

                <h2 className="font-['Playfair_Display'] text-3xl font-semibold text-[#45697b]">

                  {authScreen === "login"
                    ? "Welcome Back"
                    : "Create Account"}

                </h2>

                <p className="mt-2 text-sm text-[#78939d]">

                  {authScreen === "login"
                    ? "Sign in to continue to CivicConnect"
                    : "Join CivicConnect and make your city better"}

                </p>

              </div>


              {/* ROLE */}

              <div className="mb-7 rounded-2xl bg-[#f2f5ef] p-1.5">

                <div className="grid grid-cols-2 gap-1.5">

                  <button
                    type="button"
                    onClick={() =>
                      saveRole("citizen")
                    }
                    className={`rounded-xl py-3 text-sm font-semibold transition ${
                      role === "citizen"
                        ? "bg-white text-[#45697b] shadow-sm"
                        : "text-[#8aa0a4]"
                    }`}
                  >
                    Citizen
                  </button>


                  <button
                    type="button"
                    onClick={() =>
                      saveRole("municipal")
                    }
                    className={`rounded-xl py-3 text-sm font-semibold transition ${
                      role === "municipal"
                        ? "bg-white text-[#45697b] shadow-sm"
                        : "text-[#8aa0a4]"
                    }`}
                  >
                    Municipal Authority
                  </button>

                </div>

              </div>


              {authMessage && (

                <div className="mb-5 rounded-xl border border-[#cddfd5] bg-[#eef7f1] px-4 py-3 text-sm text-[#55786b]">

                  {authMessage}

                </div>

              )}


              {authScreen === "signup" && (

                <AuthInput
                  label="Full Name"
                  value={name}
                  placeholder="Enter your full name"
                  error={errors.name}
                  onChange={setName}
                  icon={
                    <span>●</span>
                  }
                />

              )}


              <AuthInput
                label="Email or Phone Number"
                value={identifier}
                placeholder="Enter email or mobile number"
                error={errors.identifier}
                onChange={setIdentifier}
                icon={
                  <span>✉</span>
                }
              />


              <AuthInput
                label="Password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                value={password}
                placeholder="Enter your password"
                error={errors.password}
                onChange={setPassword}
                icon={
                  <span>•••</span>
                }
                rightElement={
                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        !showPassword
                      )
                    }
                    className="text-xs font-semibold text-[#78939d]"
                  >
                    {showPassword
                      ? "Hide"
                      : "Show"}
                  </button>
                }
              />


              {authScreen === "signup" && (

                <AuthInput
                  label="Confirm Password"
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  value={confirmPassword}
                  placeholder="Confirm your password"
                  error={
                    errors.confirmPassword
                  }
                  onChange={
                    setConfirmPassword
                  }
                  icon={
                    <span>•••</span>
                  }
                  rightElement={
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(
                          !showConfirmPassword
                        )
                      }
                      className="text-xs font-semibold text-[#78939d]"
                    >
                      {showConfirmPassword
                        ? "Hide"
                        : "Show"}
                    </button>
                  }
                />

              )}


              {authScreen === "login" && (

                <div className="-mt-1 mb-5 flex justify-end">

                  <button
                    type="button"
                    onClick={
                      handleForgotPassword
                    }
                    className="text-sm font-semibold text-[#668a81]"
                  >
                    Forgot password?
                  </button>

                </div>

              )}


              <button
                type="button"
                disabled={loading}
                onClick={
                  authScreen === "login"
                    ? handleLogin
                    : handleSignup
                }
                className="flex h-14 w-full items-center justify-center rounded-2xl bg-[#45697b] text-sm font-semibold text-white shadow-[0_10px_25px_rgba(69,105,123,0.18)] transition hover:bg-[#3b5d6e] disabled:opacity-60"
              >

                {loading
                  ? "Please wait..."
                  : authScreen === "login"
                  ? "Sign In"
                  : "Create Account"}

              </button>


              <div className="my-7 flex items-center gap-4">

                <div className="h-px flex-1 bg-[#e2e7e3]" />

                <span className="text-xs text-[#9aabad]">
                  OR
                </span>

                <div className="h-px flex-1 bg-[#e2e7e3]" />

              </div>


              <div className="flex gap-3">

                <SocialButton
                  onClick={
                    handleGoogleLogin
                  }
                  disabled={loading}
                >
                  <span className="font-bold text-[#4285F4]">
                    G
                  </span>
                  Google
                </SocialButton>


                <SocialButton
                  onClick={
                    handleGithubLogin
                  }
                  disabled={loading}
                >
                  GitHub
                </SocialButton>

              </div>


              <div className="mt-7 text-center text-sm text-[#78939d]">

                {authScreen === "login"
                  ? "Don't have an account?"
                  : "Already have an account?"}

                <button
                  type="button"
                  onClick={() => {

                    setAuthScreen(
                      authScreen === "login"
                        ? "signup"
                        : "login"
                    );

                    setErrors({});

                  }}
                  className="ml-1 font-semibold text-[#45697b]"
                >

                  {authScreen === "login"
                    ? "Create Account"
                    : "Sign In"}

                </button>

              </div>

            </div>

          </div>

        </main>

      </div>

    );

  }


  // ==========================================================
  // ONBOARDING
  // ==========================================================

  if (
    role === "citizen" &&
    showOnboarding
  ) {

    return (

      <CitizenOnboarding
        step={onboardingStep}
        onNext={handleOnboardingNext}
        onSkip={handleOnboardingSkip}
        t={t}
      />

    );

  }


  // ==========================================================
  // LANGUAGE SELECTION
  // ==========================================================

  if (
    role === "citizen" &&
    showLanguageSelection
  ) {

    return (

      <LanguageSelection
        onSelect={selectLanguage}
        selectedLanguage={language}
      />

    );

  }


  // ==========================================================
  // MUNICIPAL DASHBOARD
  // ==========================================================

  

  // ==========================================================
  // MUNICIPAL DASHBOARD
  // ==========================================================

  if (role === "municipal" && activePage === "municipal-dashboard") {
    return (
      <MunicipalDashboard
        user={user}
        complaints={municipalComplaints}
        announcements={announcements}
        onUpdateStatus={updateComplaintStatus}
        onCreateAnnouncement={createAnnouncement}
        onEditAnnouncement={editAnnouncement}
        onDeleteAnnouncement={deleteAnnouncement}
        onLogout={handleLogout}
        theme={municipalTheme}
        setTheme={setMunicipalTheme}
      />
    );
  }

  // ==========================================================
  // LOCATION PERMISSION
  // ==========================================================

  if (showLocationPrompt && role === "citizen") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f8e9] px-5 py-8">
        <div className="w-full max-w-md rounded-[32px] border border-[#dce6dc] bg-white p-8 text-center shadow-[0_20px_60px_rgba(69,105,123,0.10)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8efe8] text-3xl text-[#668a81]">📍</div>
          <h1 className="mt-6 font-['Playfair_Display'] text-3xl font-semibold text-[#45697b]">Enable Location?</h1>
          <p className="mt-3 text-sm leading-6 text-[#78939d]">
            Location helps CivicConnect show complaints and public facilities near you and helps prevent duplicate reports for the same local issue.
          </p>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <button type="button" onClick={disableLocation} className="rounded-2xl border border-[#dce6dc] bg-white px-4 py-3 text-sm font-semibold text-[#668a81]">Not Now</button>
            <button type="button" onClick={enableLocation} className="rounded-2xl bg-[#45697b] px-4 py-3 text-sm font-semibold text-white">Enable Location</button>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // MAIN CITIZEN APPLICATION
  // ==========================================================

  return (

    <div className="min-h-screen bg-[#f7f8e9] text-[#45697b]">


      {/* ======================================================
          TOP HEADER
          ====================================================== */}

      <header className="sticky top-0 z-40 border-b border-[#dfe6df] bg-[#f7f8e9]/95 backdrop-blur-md">

        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5">

          <button
            type="button"
            onClick={() =>
              navigate("home")
            }
            className="flex items-center gap-3"
          >

            <img
              src="/civicconnect-logo.png"
              alt="CivicConnect"
              className="h-10 w-10 object-contain"
            />

            <div className="hidden sm:block">

              <h1 className="font-['Playfair_Display'] text-2xl font-bold">

                Civic
                <span className="text-[#6e927e]">
                  Connect
                </span>

              </h1>

              <p className="text-[8px] font-semibold tracking-[0.15em] text-[#78939d]">
                CONNECTING CITIZENS WITH THEIR CITY
              </p>

            </div>

          </button>


          <div className="flex items-center gap-2">

            <div className="hidden items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs md:flex">

              <span className="text-[#668a81]">
                ●
              </span>

              {t.location}

            </div>


            <button
              type="button"
              onClick={() =>
                navigate("profile")
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#668a81] shadow-sm"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Profile"
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span>●</span>
              )}
            </button>

          </div>

        </div>

      </header>

      {/* ===== FLOATING LANGUAGE SWITCHER ===== */}
      <FloatingLanguageSwitcher
        language={language}
        onSelect={selectLanguage}
        t={t}
      />

      {/* ===== FLOATING HELP CENTER ===== */}
      <button
        type="button"
        onClick={() => navigate("help-center")}
        aria-label={t.helpCenter}
        title={t.helpCenter}
        className="fixed bottom-24 left-5 z-50 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#f7f8e9] bg-[#6e927e] text-lg text-white shadow-[0_8px_24px_rgba(69,105,123,0.22)] transition hover:scale-105 lg:bottom-6 lg:left-auto lg:right-24"
      >
        ?
      </button>

      {/* ======================================================
          PAGE AREA
          ====================================================== */}

      <main className="mx-auto max-w-6xl px-5 py-7 pb-28 lg:pb-10">


        {/* ====================================================
            HOME
            ==================================================== */}

        {activePage === "home" && (

          <CitizenHome
            user={user}
            complaints={complaints}
            t={t}
            navigate={navigate}
          />

        )}


        {/* ====================================================
            MAP
            ==================================================== */}

        {activePage === "map" && (

          <MapPage
            t={t}
            navigate={navigate}
            userLocation={userLocation}
            nearbyComplaints={nearbyComplaints}
            onEnableLocation={enableLocation}
          />

        )}


        {/* ====================================================
            REPORT
            ==================================================== */}

        {activePage === "report" && (

          <ReportPage
            t={t}
            category={reportCategory}
            setCategory={(value) => {
              setReportCategory(value);
              setReportImage(null);
              setPhotoAnalysis(null);
              setReportValidationMessage("");
            }}
            description={reportDescription}
            setDescription={
              setReportDescription
            }
            location={reportLocation}
            setLocation={
              setReportLocation
            }
            image={reportImage}
            setImage={(file) => {
              setReportImage(file);
              if (!file) {
                setPhotoAnalysis(null);
                setReportValidationMessage("");
              }
            }}
            reportValidationMessage={reportValidationMessage}
            photoAnalysis={photoAnalysis}
            loading={loading}
            onValidatePhoto={validateSelectedPhoto}
            onSubmit={submitComplaint}
            onBack={() =>
              navigate("home")
            }
          />

        )}


        {/* ====================================================
            COMPLAINTS
            ==================================================== */}

        {activePage === "complaints" && (

          <ComplaintsPage
            complaints={complaints}
            t={t}
            onBack={() =>
              navigate("home")
            }
            onSelect={(complaint) => {

              setSelectedComplaint(
                complaint
              );

              navigate(
                "complaint-details"
              );

            }}
            onReport={() =>
              navigate("report")
            }
          />

        )}


        {/* ====================================================
            COMPLAINT DETAILS
            ==================================================== */}

        {activePage ===
          "complaint-details" &&
          selectedComplaint && (

            <ComplaintDetails
              complaint={
                selectedComplaint
              }
              t={t}
              onBack={() =>
                navigate("complaints")
              }
            />

          )}


        {/* ====================================================
            FACILITIES
            ==================================================== */}

        {activePage === "facilities" && (

          <FacilitiesPage
            t={t}
            userLocation={userLocation}
            onEnableLocation={enableLocation}
            onBack={() => navigate("home")}
          />

        )}


        {/* ====================================================
            UPDATES
            ==================================================== */}

        {activePage === "updates" && (

          <SimplePage
            title={t.municipalUpdates}
            subtitle="Important updates published by municipal authorities."
            onBack={() =>
              navigate("home")
            }
          >

            {announcements.length === 0 ? (
              <EmptyFeature
                title="Municipal Updates"
                text="Official municipal announcements will appear here once they are published."
              />
            ) : (
              <div className="space-y-4">
                {announcements.map((announcement) => (
                  <article
                    key={announcement.announcement_id}
                    className="rounded-[24px] border border-[#dce6dc] bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-[#45697b]">
                          {announcement.title}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-[#78939d]">
                          {announcement.description}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#edf4ed] px-3 py-1 text-xs font-semibold text-[#668a81]">
                        {announcement.area || "City-wide"}
                      </span>
                    </div>
                    <p className="mt-4 text-xs text-[#9aabad]">
                      Published {announcement.date}
                    </p>
                  </article>
                ))}
              </div>
            )}

          </SimplePage>

        )}


        {/* ====================================================
            EMERGENCY
            ==================================================== */}

        {activePage === "emergency" && (

          <SimplePage
            title={t.emergency}
            subtitle="Quick access to emergency services."
            onBack={() =>
              navigate("home")
            }
          >

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

              {[
                ["Police", "100"],
                ["Ambulance", "108"],
                ["Fire Brigade", "101"],
                ["Women Helpline", "1091"],
                ["Child Helpline", "1098"],
                ["Disaster Management", "1078"],
              ].map(
                ([service, number]) => (

                  <a
                    key={service}
                    href={`tel:${number}`}
                    className="rounded-[24px] border border-[#dce6dc] bg-white p-6 shadow-sm transition hover:-translate-y-1"
                  >

                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf1ea] text-[#668a81]">
                      ☎
                    </div>

                    <h3 className="mt-4 font-semibold">
                      {service}
                    </h3>

                    <p className="mt-1 text-2xl font-bold">
                      {number}
                    </p>

                  </a>

                )
              )}

            </div>

          </SimplePage>

        )}


        {/* ====================================================
            HELP CENTER
            ==================================================== */}

        {activePage === "help-center" && (

          <HelpCenterPage
            user={user}
            postgresUserId={postgresUserId}
            language={language}
            t={t}
            navigate={navigate}
          />

        )}


        {/* ====================================================
            PROFILE
            ==================================================== */}

        {activePage === "profile" && (

          <ProfilePage
            user={user}
            language={language}
            setLanguage={
              selectLanguage
            }
            onLogout={
              handleLogout
            }
            navigate={navigate}
            t={t}
          />

        )}

      </main>


      {/* ======================================================
          BOTTOM NAVIGATION
          ====================================================== */}

      <CitizenBottomNav
        activePage={activePage}
        navigate={navigate}
        t={t}
      />

    </div>

  );

}


// ============================================================
// FLOATING LANGUAGE SWITCHER
// ============================================================

function FloatingLanguageSwitcher({
  language,
  onSelect,
  t,
}: {
  language: Language;
  onSelect: (language: Language) => void;
  t: any;
}) {
  const [open, setOpen] = useState(false);

  const languages: { id: Language; label: string; short: string }[] = [
    { id: "english", label: "English", short: "EN" },
    { id: "hindi", label: "हिन्दी", short: "हि" },
    { id: "marathi", label: "मराठी", short: "म" },
  ];

  return (
    <div className="fixed right-5 top-[88px] z-50">
      {open && (
        <div className="absolute right-0 top-12 w-36 overflow-hidden rounded-2xl border border-[#dce6dc] bg-white p-1.5 shadow-[0_12px_35px_rgba(69,105,123,0.16)]">
          {languages.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                language === item.id ? "bg-[#edf4ed] text-[#45697b]" : "text-[#668a81] hover:bg-[#f5f7f2]"
              }`}
            >
              <span className="w-6 text-center">{item.short}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t.translate}
        title={t.translate}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dce6dc] bg-white text-sm font-bold text-[#45697b] shadow-[0_8px_24px_rgba(69,105,123,0.12)] transition hover:scale-105"
      >
        文A
      </button>
    </div>
  );
}


// ============================================================
// CITIZEN ONBOARDING
// ============================================================

function CitizenOnboarding({
  step,
  onNext,
  onSkip,
  t,
}: {
  step: number;
  onNext: () => void;
  onSkip: () => void;
  t: any;
}) {

  const content = [

    {
      title: "Your Voice Matters",
      text: "CivicConnect gives you a simple way to report problems around your neighbourhood and city.",
      icon: "💬",
    },

    {
      title: "Stay Connected",
      text: "Track your complaints, follow municipal updates and discover useful public facilities.",
      icon: "🌱",
    },

    {
      title: "Build a Better City",
      text: "Your reports help citizens and municipal authorities work together towards cleaner and better communities.",
      icon: "🏙️",
    },

  ];


  const current = content[step];


  return (

    <div className="flex min-h-screen items-center justify-center bg-[#f7f8e9] px-5 py-8">

      <div className="w-full max-w-md">

        <div className="rounded-[32px] border border-[#dce6dc] bg-white/90 p-7 shadow-[0_20px_60px_rgba(69,105,123,0.10)] sm:p-9">

          <div className="flex justify-center">

            <img
              src="/civicconnect-logo.png"
              alt="CivicConnect"
              className="h-14 w-14 object-contain"
            />

          </div>


          <div className="mt-8 text-center">

            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#edf3eb] text-4xl">
              {current.icon}
            </div>


            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#6e927e]">
              CivicConnect
            </p>


            <h1 className="mt-3 font-['Playfair_Display'] text-3xl font-semibold text-[#45697b]">
              {current.title}
            </h1>


            <p className="mt-4 text-sm leading-7 text-[#78939d]">
              {current.text}
            </p>

          </div>


          {/* DOTS */}

          <div className="mt-8 flex justify-center gap-2">

            {[0, 1, 2].map(
              (item) => (

                <span
                  key={item}
                  className={`h-2 rounded-full transition-all ${
                    item === step
                      ? "w-7 bg-[#45697b]"
                      : "w-2 bg-[#d8e2db]"
                  }`}
                />

              )
            )}

          </div>


          <div className="mt-8 flex items-center justify-between">

            <button
              type="button"
              onClick={onSkip}
              className="px-3 py-3 text-sm font-semibold text-[#8b9da0]"
            >
              {t.skip}
            </button>


            <button
              type="button"
              onClick={onNext}
              className="rounded-xl bg-[#45697b] px-7 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#3b5d6e]"
            >
              {step === 2
                ? t.continue
                : t.next}
            </button>

          </div>

        </div>

      </div>

    </div>

  );
}


// ============================================================
// LANGUAGE SELECTION
// ============================================================

function LanguageSelection({
  onSelect,
  selectedLanguage,
}: {
  onSelect: (
    language: Language
  ) => void;
  selectedLanguage: Language;
}) {

  const languages = [

    {
      id: "english" as Language,
      name: "English",
      native: "English",
      icon: "EN",
    },

    {
      id: "hindi" as Language,
      name: "Hindi",
      native: "हिन्दी",
      icon: "हि",
    },

    {
      id: "marathi" as Language,
      name: "Marathi",
      native: "मराठी",
      icon: "म",
    },

  ];


  return (

    <div className="flex min-h-screen items-center justify-center bg-[#f7f8e9] px-5 py-8">

      <div className="w-full max-w-md">

        <div className="rounded-[32px] border border-[#dce6dc] bg-white/90 p-7 shadow-[0_20px_60px_rgba(69,105,123,0.10)] sm:p-9">

          <div className="flex justify-center">

            <img
              src="/civicconnect-logo.png"
              alt="CivicConnect"
              className="h-14 w-14 object-contain"
            />

          </div>


          <div className="mt-6 text-center">

            <h1 className="font-['Playfair_Display'] text-3xl font-semibold text-[#45697b]">
              Choose Your Language
            </h1>

            <p className="mt-2 text-sm text-[#78939d]">
              Select your preferred language
            </p>

          </div>


          <div className="mt-8 space-y-3">

            {languages.map(
              (item) => (

                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onSelect(item.id)
                  }
                  className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all ${
                    selectedLanguage ===
                    item.id
                      ? "border-[#6e927e] bg-[#edf4ed] shadow-sm"
                      : "border-[#dce6dc] bg-white hover:border-[#aabdb1]"
                  }`}
                >

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e7eee7] text-sm font-bold text-[#668a81]">
                    {item.icon}
                  </div>


                  <div className="flex-1">

                    <p className="text-sm font-semibold text-[#45697b]">
                      {item.name}
                    </p>

                    <p className="mt-0.5 text-xs text-[#8b9da0]">
                      {item.native}
                    </p>

                  </div>


                  <span className="text-[#668a81]">
                    →
                  </span>

                </button>

              )
            )}

          </div>

        </div>

      </div>

    </div>

  );
}


// ============================================================
// CITIZEN HOME
// ============================================================

function CitizenHome({
  user,
  complaints,
  t,
  navigate,
}: {
  user: any;
  complaints: Complaint[];
  t: any;
  navigate: (page: Page) => void;
}) {

  const firstName =
    user?.displayName
      ?.split(" ")[0] ||
    "Citizen";


  return (

    <div>

      {/* GREETING */}

      <section className="mb-7">

        <p className="text-sm text-[#78939d]">
          {t.welcome},
        </p>

        <h1 className="mt-1 font-['Playfair_Display'] text-3xl font-semibold text-[#45697b] sm:text-4xl">
          {firstName} 👋
        </h1>

        <p className="mt-2 max-w-xl text-sm leading-6 text-[#78939d]">
          Together, we can make our city cleaner,
          safer and better.
        </p>

      </section>


      {/* PRIMARY REPORT CARD */}

      <button
        type="button"
        onClick={() =>
          navigate("report")
        }
        className="w-full rounded-[28px] bg-[#45697b] p-6 text-left text-white shadow-[0_15px_35px_rgba(69,105,123,0.18)] transition hover:-translate-y-1"
      >

        <div className="flex items-center justify-between">

          <div>

            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">
              Civic Action
            </p>

            <h2 className="mt-2 font-['Playfair_Display'] text-2xl font-semibold">
              {t.reportIssue}
            </h2>

            <p className="mt-2 max-w-md text-sm leading-6 text-white/70">
              See something that needs attention?
              Report it directly through CivicConnect.
            </p>

          </div>


          <div className="hidden h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl sm:flex">
            +
          </div>

        </div>


        <div className="mt-5 flex items-center gap-2 text-sm font-semibold">

          {t.report}

          <span>
            →
          </span>

        </div>

      </button>


      {/* OTHER FEATURES */}

      <section className="mt-5 grid gap-4 sm:grid-cols-2">

        <FeatureCard
          title={t.myComplaints}
          text={
            complaints.length > 0
              ? `${complaints.length} complaint${
                  complaints.length > 1
                    ? "s"
                    : ""
                } reported by you`
              : t.noComplaints
          }
          icon="✓"
          onClick={() =>
            navigate("complaints")
          }
        />


        <FeatureCard
          title={t.publicFacilities}
          text="Find useful public services near you."
          icon="⌂"
          onClick={() =>
            navigate("facilities")
          }
        />


        <FeatureCard
          title={t.municipalUpdates}
          text="Stay informed about important city updates."
          icon="!"
          onClick={() =>
            navigate("updates")
          }
        />


        <FeatureCard
          title={t.emergency}
          text="Quick access to emergency helplines."
          icon="☎"
          onClick={() =>
            navigate("emergency")
          }
        />

      </section>


      {/* RECENT COMPLAINTS */}

      <section className="mt-8">

        <div className="mb-4 flex items-end justify-between">

          <div>

            <h2 className="font-['Playfair_Display'] text-2xl font-semibold">
              {t.recentComplaints}
            </h2>

            <p className="mt-1 text-xs text-[#8b9da0]">
              Your civic activity
            </p>

          </div>


          {complaints.length > 0 && (

            <button
              type="button"
              onClick={() =>
                navigate("complaints")
              }
              className="text-xs font-semibold text-[#668a81]"
            >
              {t.viewAll}
            </button>

          )}

        </div>


        {complaints.length === 0 ? (

          <div className="rounded-[24px] border border-dashed border-[#ccd9ce] bg-white/60 p-8 text-center">

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#edf3eb] text-xl text-[#668a81]">
              +
            </div>

            <h3 className="mt-4 font-semibold">
              {t.noComplaints}
            </h3>

            <p className="mt-2 text-xs leading-5 text-[#8b9da0]">
              Your submitted civic complaints will appear here.
            </p>

            <button
              type="button"
              onClick={() =>
                navigate("report")
              }
              className="mt-5 rounded-xl bg-[#45697b] px-5 py-2.5 text-xs font-semibold text-white"
            >
              {t.startReporting}
            </button>

          </div>

        ) : (

          <div className="space-y-3">

            {complaints
              .slice(0, 3)
              .map(
                (complaint) => (

                  <button
                    key={complaint.id}
                    type="button"
                    onClick={() => {

                      navigate(
                        "complaints"
                      );

                    }}
                    className="flex w-full items-center justify-between rounded-[22px] border border-[#dce6dc] bg-white p-5 text-left shadow-sm"
                  >

                    <div>

                      <p className="text-xs text-[#8b9da0]">
                        #{complaint.id}
                      </p>

                      <h3 className="mt-1 font-semibold">
                        {complaint.title}
                      </h3>

                      <p className="mt-1 text-xs text-[#78939d]">
                        {complaint.location}
                      </p>

                    </div>

                    <StatusBadge
                      status={
                        complaint.status
                      }
                    />

                  </button>

                )
              )}

          </div>

        )}

      </section>


      {/* HELP CENTER */}

      <button
        type="button"
        onClick={() => navigate("help-center")}
        className="mt-6 w-full rounded-[24px] border border-[#dce6dc] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#edf3eb] text-xl text-[#45697b]">
            ?
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-[#45697b]">{t.helpCenter}</h3>
            <p className="mt-1 text-xs leading-5 text-[#78939d]">{t.howCanWeHelp}</p>
          </div>
          <span className="text-lg text-[#8b9da0]">→</span>
        </div>
      </button>

    </div>

  );
}


// ============================================================
// FEATURE CARD
// ============================================================

function FeatureCard({
  title,
  text,
  icon,
  onClick,
}: {
  title: string;
  text: string;
  icon: string;
  onClick: () => void;
}) {
  const cardStyles: Record<string, string> = {
    "My Complaints":
      "bg-gradient-to-br from-[#e7f2ee] to-[#dcece5] border-[#cbded5]",

    "Public Facilities":
      "bg-gradient-to-br from-[#eeeaf7] to-[#e5def2] border-[#d9cfe8]",

    "Municipal Updates":
      "bg-gradient-to-br from-[#f8eadc] to-[#f4dfcc] border-[#ead5c0]",

    "Emergency Services":
      "bg-gradient-to-br from-[#e4edf4] to-[#d8e6ef] border-[#cbdbe5]",

    "मेरी शिकायतें":
      "bg-gradient-to-br from-[#e7f2ee] to-[#dcece5] border-[#cbded5]",

    "सार्वजनिक सुविधाएँ":
      "bg-gradient-to-br from-[#eeeaf7] to-[#e5def2] border-[#d9cfe8]",

    "नगरपालिका अपडेट":
      "bg-gradient-to-br from-[#f8eadc] to-[#f4dfcc] border-[#ead5c0]",

    "आपातकालीन सेवाएँ":
      "bg-gradient-to-br from-[#e4edf4] to-[#d8e6ef] border-[#cbdbe5]",

    "माझ्या तक्रारी":
      "bg-gradient-to-br from-[#e7f2ee] to-[#dcece5] border-[#cbded5]",

    "सार्वजनिक सुविधा":
      "bg-gradient-to-br from-[#eeeaf7] to-[#e5def2] border-[#d9cfe8]",

    "महापालिका अपडेट्स":
      "bg-gradient-to-br from-[#f8eadc] to-[#f4dfcc] border-[#ead5c0]",

    "आपत्कालीन सेवा":
      "bg-gradient-to-br from-[#e4edf4] to-[#d8e6ef] border-[#cbdbe5]",
  };

  const iconStyles: Record<string, string> = {
    "My Complaints":
      "bg-[#d2e6dd] text-[#527b6b]",

    "Public Facilities":
      "bg-[#ddd4ec] text-[#705d8c]",

    "Municipal Updates":
      "bg-[#efd8c1] text-[#9a6d45]",

    "Emergency Services":
      "bg-[#cfdfeb] text-[#55758b]",

    "मेरी शिकायतें":
      "bg-[#d2e6dd] text-[#527b6b]",

    "सार्वजनिक सुविधाएँ":
      "bg-[#ddd4ec] text-[#705d8c]",

    "नगरपालिका अपडेट":
      "bg-[#efd8c1] text-[#9a6d45]",

    "आपातकालीन सेवाएँ":
      "bg-[#cfdfeb] text-[#55758b]",

    "माझ्या तक्रारी":
      "bg-[#d2e6dd] text-[#527b6b]",

    "सार्वजनिक सुविधा":
      "bg-[#ddd4ec] text-[#705d8c]",

    "महापालिका अपडेट्स":
      "bg-[#efd8c1] text-[#9a6d45]",

    "आपत्कालीन सेवा":
      "bg-[#cfdfeb] text-[#55758b]",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group rounded-[26px] border p-5 text-left shadow-[0_8px_25px_rgba(69,105,123,0.07)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_15px_35px_rgba(69,105,123,0.12)] ${
        cardStyles[title] || "border-[#dce6dc] bg-white"
      }`}
    >
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-semibold ${
          iconStyles[title] ||
          "bg-[#e8efe8] text-[#668a81]"
        }`}
      >
        {icon}
      </div>

      <div className="mt-5 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-['Playfair_Display'] text-xl font-semibold text-[#45697b]">
            {title}
          </h3>

          <p className="mt-1.5 text-xs leading-5 text-[#71898f]">
            {text}
          </p>
        </div>

        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/60 text-sm text-[#668a81] transition-transform duration-300 group-hover:translate-x-1">
          →
        </span>
      </div>
    </button>
  );
}


// ============================================================
// REPORT PAGE
// ============================================================

function ReportPage({
  t,
  category,
  setCategory,
  description,
  setDescription,
  location,
  setLocation,
  image,
  setImage,
  reportValidationMessage,
  photoAnalysis,
  loading,
  onValidatePhoto,
  onSubmit,
  onBack,
}: {
  t: any;
  category: string;
  setCategory: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  location: string;
  setLocation: (value: string) => void;
  image: File | null;
  setImage: (file: File | null) => void;
  reportValidationMessage: string;
  photoAnalysis: PhotoValidationResult | null;
  loading: boolean;
  onValidatePhoto: (file: File | null) => Promise<boolean>;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const [showCamera, setShowCamera] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [mapError, setMapError] = useState("");
  const [mapSearch, setMapSearch] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [selectedMapLocation, setSelectedMapLocation] = useState("");
  const [mapSearchResults, setMapSearchResults] = useState<any[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const searchMarkersRef = useRef<any[]>([]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraStream(null);
    setCameraReady(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  };

  const handlePhotoCandidate = async (file: File | null) => {
    if (!file) {
      setImage(null);
      return;
    }

    // Do not leave an unvalidated image attached to a complaint.
    setImage(null);
    const valid = await onValidatePhoto(file);
    if (valid) setImage(file);
  };

  const openCamera = async () => {
    setCameraError("");
    setCameraReady(false);
    setIsCapturing(false);
    setShowCamera(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Live camera access is not supported here. Use the device camera option below, or open CivicConnect through localhost/HTTPS."
      );
      return;
    }

    try {
      // Ask for the rear camera when available. The preview uses object-contain
      // so the framing is not cropped to fit the modal.
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraStream(stream);
    } catch (error: any) {
      console.error("Camera access failed:", error);
      const reason = error?.name === "NotAllowedError"
        ? "Camera permission was blocked. Allow camera access in your browser settings and try again."
        : error?.name === "NotFoundError"
        ? "No camera was found on this device. You can use the device camera or choose a photo instead."
        : "The camera could not be opened. Try again or use the device camera option below.";
      setCameraError(reason);
      setCameraStream(null);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!cameraReady || !video || !canvas || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError("The camera preview is not ready yet. Wait for the live preview, then capture the photo.");
      return;
    }

    setIsCapturing(true);
    setCameraError("");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      setIsCapturing(false);
      setCameraError("Photo capture is unavailable in this browser. Use the device camera option instead.");
      return;
    }

    // Copy the complete camera frame without cropping it.
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(async (blob) => {
      if (!blob) {
        setIsCapturing(false);
        setCameraError("The photo could not be captured. Please try again.");
        return;
      }

      const file = new File(
        [blob],
        `civicconnect-${Date.now()}.jpg`,
        { type: "image/jpeg", lastModified: Date.now() }
      );

      stopCamera();
      setShowCamera(false);
      try {
        await handlePhotoCandidate(file);
      } finally {
        setIsCapturing(false);
      }
    }, "image/jpeg", 0.94);
  };

  useEffect(() => {
    if (!image) {
      setImagePreviewUrl(null);
      return;
    }
    const previewUrl = URL.createObjectURL(image);
    setImagePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [image]);

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    if (!showCamera || !cameraStream || !videoRef.current) return;

    const video = videoRef.current;
    let cancelled = false;
    video.srcObject = cameraStream;
    video.muted = true;
    video.playsInline = true;

    const startPreview = async () => {
      try {
        await video.play();
        if (!cancelled && video.videoWidth > 0 && video.videoHeight > 0) {
          setCameraReady(true);
          setCameraError("");
        }
      } catch (error) {
        console.error("Could not start camera preview:", error);
        if (!cancelled) {
          setCameraError("Camera opened, but its preview did not start. Try again or use the device camera option below.");
          setCameraReady(false);
        }
      }
    };

    const onMetadata = () => { void startPreview(); };
    video.addEventListener("loadedmetadata", onMetadata);
    if (video.readyState >= 1) void startPreview();

    return () => {
      cancelled = true;
      video.removeEventListener("loadedmetadata", onMetadata);
    };
  }, [showCamera, cameraStream]);

  useEffect(() => {
    if (!showMapPicker) return;

    let cancelled = false;

    const loadLeaflet = () => {
      if (window.L) {
        initializeLeafletMap();
        return;
      }

      const existingCss = document.getElementById("civicconnect-leaflet-css");
      if (!existingCss) {
        const link = document.createElement("link");
        link.id = "civicconnect-leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const existingScript = document.getElementById("civicconnect-leaflet-script") as HTMLScriptElement | null;
      if (existingScript) {
        existingScript.addEventListener("load", initializeLeafletMap, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.id = "civicconnect-leaflet-script";
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = initializeLeafletMap;
      script.onerror = () => setMapError("The map could not be loaded. Please check your internet connection and try again.");
      document.body.appendChild(script);
    };

    const initializeLeafletMap = () => {
      if (cancelled || !window.L || !mapRef.current) return;

      const L = window.L;
      const pune = [18.5204, 73.8567];
      const map = L.map(mapRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).setView(pune, 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);

      mapInstanceRef.current = map;
      setMapReady(true);

      map.on("click", (event: any) => {
        if (!event?.latlng) return;
        selectMapPoint(event.latlng.lat, event.latlng.lng, map);
      });

      setTimeout(() => map.invalidateSize(), 150);
    };

    loadLeaflet();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      markerRef.current = null;
      searchMarkersRef.current = [];
      setMapSearchResults([]);
      setMapReady(false);
    };
  }, [showMapPicker]);

  const reverseGeocode = async (lat: number, lng: number) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`,
        { headers: { Accept: "application/json" } }
      );
      if (!response.ok) throw new Error("Reverse geocoding failed");
      const data = await response.json();
      return data?.display_name || `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    } catch {
      return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    }
  };

  const selectMapPoint = async (lat: number, lng: number, map = mapInstanceRef.current, providedAddress?: string) => {
    if (!map || !window.L) return;
    const L = window.L;

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      markerRef.current = L.marker([lat, lng], { draggable: true }).addTo(map);
      markerRef.current.on("dragend", async (event: any) => {
        const position = event.target.getLatLng();
        await selectMapPoint(position.lat, position.lng, map);
      });
    }

    map.panTo([lat, lng]);
    setMapError("");

    if (providedAddress) {
      setSelectedMapLocation(providedAddress);
      return;
    }

    setSelectedMapLocation("Finding address…");
    const address = await reverseGeocode(lat, lng);
    setSelectedMapLocation(address);
  };

  const searchMapArea = async () => {
    const query = mapSearch.trim();
    if (!query || !mapInstanceRef.current) return;

    setMapError("");
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&countrycodes=in&q=${encodeURIComponent(`${query}, Pune, Maharashtra`)}`,
        { headers: { Accept: "application/json" } }
      );
      if (!response.ok) throw new Error("Search failed");
      const results = await response.json();

      if (!Array.isArray(results) || results.length === 0) {
        setMapSearchResults([]);
        setMapError("No matching locations found. Try another area, landmark, or Pune locality.");
        return;
      }

      const L = window.L;
      const map = mapInstanceRef.current;
      if (!L || !map) return;

      const visibleResults = results.slice(0, 8);
      setMapSearchResults(visibleResults);

      searchMarkersRef.current.forEach((marker) => marker.remove());
      searchMarkersRef.current = [];

      const bounds = L.latLngBounds([]);
      visibleResults.forEach((result: any, index: number) => {
        const lat = Number(result.lat);
        const lon = Number(result.lon);
        if (Number.isNaN(lat) || Number.isNaN(lon)) return;

        bounds.extend([lat, lon]);
        const marker = L.marker([lat, lon]).addTo(map);
        marker.bindPopup(`<strong>${String(result.display_name || result.name || "Location").replace(/[<>]/g, "")}</strong><br/><span style="font-size:11px">Click this marker to select</span>`);
        marker.on("click", () => {
          selectMapPoint(lat, lon, map, result.display_name);
        });
        searchMarkersRef.current.push(marker);
      });

      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
      }

      // Keep the first result visible in the selected-location area without
      // forcing the user to choose it; the user can select any result/marker.
      setSelectedMapLocation("");
    } catch (error) {
      console.error("OpenStreetMap search error:", error);
      setMapError("Location search is temporarily unavailable. You can still click directly on the map.");
    }
  };

  const confirmMapLocation = () => {
    if (!selectedMapLocation) return;
    setLocation(selectedMapLocation);
    setShowMapPicker(false);
  };


  const categories = [
    "Garbage",
    "Pothole",
    "Streetlight",
    "Water",
    "Drainage",
    "Other",
  ];


  return (

    <div className="mx-auto max-w-3xl">

      <PageTitle
        title={t.reportIssue}
        subtitle="Tell us what needs attention."
        onBack={onBack}
      />


      {/* CATEGORY */}

      <section className="rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">

        <Step
          number="1"
          title="Select Category"
        />


        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">

          {categories.map(
            (item) => (

              <button
                key={item}
                type="button"
                onClick={() =>
                  setCategory(item)
                }
                className={`rounded-2xl border p-4 transition ${
                  category === item
                    ? "border-[#6e927e] bg-[#edf4ed]"
                    : "border-[#dce6dc] bg-[#fafbf8]"
                }`}
              >

                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8efe8] text-[#668a81]">
                  {item === "Garbage"
                    ? "♻"
                    : item === "Water"
                    ? "≈"
                    : item === "Streetlight"
                    ? "☼"
                    : item === "Pothole"
                    ? "●"
                    : "+"}
                </div>

                <p className="mt-2 text-xs font-semibold">
                  {item}
                </p>

              </button>

            )
          )}

        </div>

      </section>


      {/* PHOTO */}

      <section className="mt-5 rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">
        <Step number="2" title="Upload Photo" />

        <div className="mt-5 rounded-2xl border-2 border-dashed border-[#ccd9ce] bg-[#fafbf8] p-5">
          <input
            ref={cameraInputRef}
            id="report-camera-input"
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0] || null;
              input.value = "";
              stopCamera();
              setShowCamera(false);
              void handlePhotoCandidate(file);
            }}
          />
          <input
            id="report-gallery-input"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = input.files?.[0] || null;
              input.value = "";
              void handlePhotoCandidate(file);
            }}
          />

          <div className="flex flex-col items-center justify-center text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e8efe8] text-xl text-[#668a81]">📷</span>
            <p className="mt-3 text-sm font-semibold">{image ? image.name : t.photoOptions}</p>
            <p className="mt-1 text-xs text-[#8b9da0]">Take a photo with your camera or choose one from your gallery.</p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={openCamera}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#dce6dc] bg-white px-3 py-3 text-xs font-semibold text-[#45697b] transition hover:bg-[#edf4ed]"
            >
              📷 {t.takePhoto}
            </button>
            <label
              htmlFor="report-gallery-input"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dce6dc] bg-white px-3 py-3 text-xs font-semibold text-[#45697b] transition hover:bg-[#edf4ed]"
            >
              🖼️ {t.chooseFromGallery}
            </label>
          </div>
        </div>
      </section>

      {image && imagePreviewUrl && (
        <section className="mt-4 overflow-hidden rounded-[24px] border border-[#cddfd5] bg-white p-4 shadow-sm sm:flex sm:items-center sm:gap-4">
          <img
            src={imagePreviewUrl}
            alt="Validated civic issue photo preview"
            className="h-44 w-full rounded-2xl bg-[#f2f4f0] object-cover sm:w-56"
          />
          <div className="mt-3 min-w-0 flex-1 sm:mt-0">
            <p className="text-sm font-semibold text-[#45697b]">Photo validated successfully</p>
            <p className="mt-1 break-all text-xs text-[#78939d]">{image.name}</p>
            <p className="mt-2 text-xs leading-5 text-[#668a81]">
              This photo will be uploaded and linked to your complaint when you submit the report.
            </p>
            <button
              type="button"
              onClick={() => setImage(null)}
              className="mt-3 rounded-xl border border-[#e4d5cf] bg-[#fbf3ef] px-3 py-2 text-xs font-semibold text-[#a56f59]"
            >
              Remove photo / retake
            </button>
          </div>
        </section>
      )}

      {showCamera && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-[28px] bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4">
              <h3 className="font-semibold text-[#45697b]">Take Photo</h3>
              <button type="button" onClick={() => { stopCamera(); setShowCamera(false); }} className="rounded-full px-3 py-1 text-lg text-[#45697b]">×</button>
            </div>
            <div className="relative mx-4 mt-1 flex aspect-[4/3] max-h-[58vh] items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-[#090d10] sm:mx-5">
              {cameraStream ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="px-6 text-center text-white/80">
                  <div className="text-4xl">📷</div>
                  <p className="mt-3 text-sm font-semibold">Camera preview unavailable</p>
                  <p className="mt-1 text-xs text-white/60">Try opening the live camera again or use your device camera.</p>
                </div>
              )}
              {cameraReady && (
                <div className="pointer-events-none absolute inset-[7%] rounded-2xl border border-white/80">
                  <span className="absolute left-1/2 top-0 h-full border-l border-white/20" />
                  <span className="absolute left-0 top-1/2 w-full border-t border-white/20" />
                  <span className="absolute -left-px -top-px h-7 w-7 rounded-tl-2xl border-l-[3px] border-t-[3px] border-white" />
                  <span className="absolute -right-px -top-px h-7 w-7 rounded-tr-2xl border-r-[3px] border-t-[3px] border-white" />
                  <span className="absolute -bottom-px -left-px h-7 w-7 rounded-bl-2xl border-b-[3px] border-l-[3px] border-white" />
                  <span className="absolute -bottom-px -right-px h-7 w-7 rounded-br-2xl border-b-[3px] border-r-[3px] border-white" />
                </div>
              )}
              {cameraReady && (
                <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white">
                  Live preview · Frame your civic issue
                </span>
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />
            {cameraError && (
              <div className="mx-5 mt-4 space-y-3 rounded-2xl border border-[#efd8c1] bg-[#fff8f0] p-4 text-center">
                <p className="text-xs leading-5 font-semibold text-[#9a6d45]">{cameraError}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => { stopCamera(); void openCamera(); }}
                    className="rounded-xl bg-[#45697b] px-4 py-3 text-xs font-semibold text-white"
                  >
                    Try Live Camera Again
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="rounded-xl border border-[#dce6dc] bg-white px-4 py-3 text-xs font-semibold text-[#45697b]"
                  >
                    Use Device Camera / Choose Photo
                  </button>
                </div>
              </div>
            )}
            {!cameraError && !cameraReady && (
              <p className="px-5 pt-4 text-center text-xs text-[#78939d]">Starting camera preview… please allow camera permission.</p>
            )}
            <div className="flex flex-col items-center gap-3 px-5 py-5">
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!cameraReady || isCapturing || loading}
                className="flex min-h-14 w-full max-w-xs items-center justify-center gap-3 rounded-2xl bg-[#45697b] px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#365864] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white text-xl">●</span>
                {isCapturing ? "Capturing photo…" : "Capture Photo"}
              </button>
              <p className="text-center text-[11px] text-[#78939d]">
                Capture a clear photo. It will be validated and previewed before you submit the complaint.
              </p>
            </div>
          </div>
        </div>
      )}

      {reportValidationMessage && (
        <div className="mt-4 rounded-2xl border border-[#e5c9bf] bg-[#fff5f1] px-4 py-3 text-sm font-semibold text-[#a56f59]">
          {reportValidationMessage}
        </div>
      )}

      {photoAnalysis && (
        <section className="mt-4 rounded-2xl border border-[#dce6dc] bg-[#f7faf7] p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-[#294b3c]">AI Photo Analysis</h3>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${
              photoAnalysis.valid
                ? "bg-[#e4f3e8] text-[#287344]"
                : "bg-[#fff0eb] text-[#a34f3b]"
            }`}>
              {photoAnalysis.valid ? "Relevant photo" : "Photo not accepted"}
            </span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-white p-3">
              <p className="text-xs text-[#78939d]">Selected category</p>
              <p className="mt-1 font-semibold capitalize text-[#294b3c]">{photoAnalysis.category}</p>
            </div>
            <div className="rounded-xl bg-white p-3">
              <p className="text-xs text-[#78939d]">AI match score</p>
              <p className="mt-1 font-semibold text-[#294b3c]">{(photoAnalysis.score * 100).toFixed(1)}%</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-[#526b62]">{photoAnalysis.detail}</p>
          <p className="mt-2 text-[11px] leading-5 text-[#78939d]">
            AI screening is an aid and may make mistakes. Please check that the selected category and photo are correct.
          </p>
        </section>
      )}

      {/* LOCATION */}

      <section className="mt-5 rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">
        <Step number="3" title="Location" />

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              if (!navigator.geolocation) {
                setLocation("Current location unavailable");
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (position) => {
                  setLocation(`${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`);
                },
                () => setLocation("Current location unavailable"),
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
              );
            }}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${location && location.includes(",") && !selectedMapLocation ? "border-[#6e927e] bg-[#edf4ed]" : "border-[#dce6dc] bg-[#f5f7f2]"}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8efe8] text-lg text-[#668a81]">📍</span>
            <span>
              <span className="block text-sm font-semibold text-[#45697b]">{t.currentLocation}</span>
              <span className="mt-1 block text-[11px] text-[#8b9da0]">Use your device's current location</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setMapError(""); setSelectedMapLocation(""); setMapReady(false); setShowMapPicker(true); }}
            className="flex items-center gap-3 rounded-2xl border border-[#dce6dc] bg-[#f5f7f2] p-4 text-left transition hover:border-[#6e927e] hover:bg-[#edf4ed]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8efe8] text-lg text-[#668a81]">🗺️</span>
            <span>
              <span className="block text-sm font-semibold text-[#45697b]">{t.selectLocation}</span>
              <span className="mt-1 block text-[11px] text-[#8b9da0]">Search an area and select a point on the map</span>
            </span>
          </button>
        </div>

        <div className="mt-3 rounded-2xl bg-[#f5f7f2] px-4 py-3">
          <p className="text-xs text-[#8b9da0]">Report location</p>
          <p className="mt-1 text-sm font-semibold text-[#45697b]">{location || "No location selected"}</p>
        </div>
      </section>

      {showMapPicker && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-5">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#e2e8e3] px-5 py-4">
              <div>
                <h3 className="font-semibold text-[#45697b]">Select location</h3>
                <p className="mt-1 text-xs text-[#78939d]">Search Dhayari, Kothrud, a landmark, or any place, then click the map.</p>
              </div>
              <button type="button" onClick={() => setShowMapPicker(false)} className="rounded-full px-3 py-1 text-xl text-[#45697b]">×</button>
            </div>

            <div className="relative flex-1 bg-[#eef2ef]">
              <div className="absolute left-4 right-4 top-4 z-10 flex gap-2">
                <input
                  id="civicconnect-map-search"
                  value={mapSearch}
                  onChange={(event) => setMapSearch(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter") searchMapArea(); }}
                  placeholder="Search area, e.g. Dhayari"
                  className="min-w-0 flex-1 rounded-2xl border border-[#dce6dc] bg-white px-4 py-3 text-sm shadow-lg outline-none focus:border-[#668a81]"
                />
                <button type="button" onClick={searchMapArea} className="rounded-2xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white shadow-lg">Search</button>
              </div>

              {mapSearchResults.length > 0 && (
                <div className="absolute left-4 top-20 z-10 max-h-56 w-[min(360px,calc(100%-32px))] overflow-y-auto rounded-2xl border border-[#dce6dc] bg-white/95 p-2 shadow-xl backdrop-blur">
                  <p className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#8b9da0]">Locations found</p>
                  {mapSearchResults.map((result: any, index: number) => (
                    <button
                      key={`${result.place_id || result.osm_id || index}`}
                      type="button"
                      onClick={() => {
                        const lat = Number(result.lat);
                        const lon = Number(result.lon);
                        if (mapInstanceRef.current && !Number.isNaN(lat) && !Number.isNaN(lon)) {
                          mapInstanceRef.current.setView([lat, lon], 16);
                          selectMapPoint(lat, lon, mapInstanceRef.current, result.display_name);
                        }
                      }}
                      className="w-full rounded-xl px-3 py-2 text-left text-xs text-[#45697b] hover:bg-[#edf4ed]"
                    >
                      <span className="mr-2">📍</span>
                      {result.display_name}
                    </button>
                  ))}
                </div>
              )}

              <div ref={mapRef} className="h-full w-full" />

              {!mapReady && !mapError && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#f5f7f2]/80 text-sm font-semibold text-[#45697b]">Loading map…</div>
              )}

              {mapError && (
                <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-[#e5c9bf] bg-[#fff5f1] px-4 py-3 text-xs font-semibold text-[#a56f59] shadow-lg">{mapError}</div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-[#e2e8e3] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[11px] text-[#8b9da0]">Selected location</p>
                <p className="truncate text-sm font-semibold text-[#45697b]">{selectedMapLocation || "Click a point on the map"}</p>
              </div>
              <button type="button" onClick={confirmMapLocation} disabled={!selectedMapLocation} className="rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Use this location</button>
            </div>
          </div>
        </div>
      )}

      {/* DESCRIPTION */}

      <section className="mt-5 rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">

        <Step
          number="4"
          title="Description"
        />


        <textarea
          value={description}
          onChange={(event) =>
            setDescription(
              event.target.value
            )
          }
          rows={5}
          placeholder="Describe the issue..."
          className="mt-5 w-full resize-none rounded-2xl border border-[#dce6dc] bg-[#fafbf8] p-4 text-sm outline-none focus:border-[#668a81]"
        />

      </section>


      <button
        type="button"
        disabled={!description.trim() || !image || loading}
        onClick={onSubmit}
        className="mt-5 h-14 w-full rounded-2xl bg-[#45697b] text-sm font-semibold text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
      >
        Submit Complaint
      </button>

    </div>

  );
}


// ============================================================
// COMPLAINTS PAGE
// ============================================================

function ComplaintsPage({
  complaints,
  t,
  onBack,
  onSelect,
  onReport,
}: {
  complaints: Complaint[];
  t: any;
  onBack: () => void;
  onSelect: (complaint: Complaint) => void;
  onReport: () => void;
}) {

  return (

    <div>

      <PageTitle
        title={t.myComplaints}
        subtitle="Only complaints submitted from your account appear here."
        onBack={onBack}
      />


      {complaints.length === 0 ? (

        <div className="rounded-[28px] border border-dashed border-[#ccd9ce] bg-white/60 p-10 text-center">

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#edf3eb] text-[#668a81]">
            +
          </div>

          <h2 className="mt-4 font-semibold">
            No complaints yet
          </h2>

          <p className="mt-2 text-sm text-[#8b9da0]">
            Complaints you submit will appear here.
          </p>

          <button
            type="button"
            onClick={onReport}
            className="mt-5 rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white"
          >
            {t.reportIssue}
          </button>

        </div>

      ) : (

        <div className="grid gap-4 md:grid-cols-2">

          {complaints.map(
            (complaint) => (

              <button
                key={complaint.id}
                type="button"
                onClick={() =>
                  onSelect(
                    complaint
                  )
                }
                className="rounded-[24px] border border-[#dce6dc] bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >

                <div className="flex items-start justify-between gap-3">

                  <div>

                    <p className="text-xs text-[#8b9da0]">
                      #{complaint.id}
                    </p>

                    <h3 className="mt-1 font-semibold">
                      {complaint.title}
                    </h3>

                    <p className="mt-2 text-xs text-[#78939d]">
                      {complaint.location}
                    </p>

                  </div>

                  <StatusBadge
                    status={
                      complaint.status
                    }
                  />

                </div>

                <div className="mt-5 border-t border-[#edf0eb] pt-3 text-xs text-[#8b9da0]">
                  {complaint.date}
                </div>

              </button>

            )
          )}

        </div>

      )}

    </div>

  );
}


// ============================================================
// COMPLAINT DETAILS
// ============================================================

function ComplaintDetails({
  complaint,
  t,
  onBack,
}: {
  complaint: Complaint;
  t: any;
  onBack: () => void;
}) {

  const steps = [
    "Submitted",
    "Reviewed",
    "Assigned",
    "Work in Progress",
    "Completed",
    "Verified",
  ];


  const currentIndex =
    complaint.status === "Completed"
      ? 4
      : complaint.status === "In Progress"
      ? 3
      : 0;


  return (

    <div className="mx-auto max-w-3xl">

      <PageTitle
        title="Complaint Details"
        subtitle={`#${complaint.id}`}
        onBack={onBack}
      />


      <div className="rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">

        <div className="flex items-start justify-between gap-4">

          <div>

            <p className="text-xs font-semibold uppercase tracking-wider text-[#8b9da0]">
              {complaint.category}
            </p>

            <h2 className="mt-1 font-['Playfair_Display'] text-2xl font-semibold">
              {complaint.title}
            </h2>

            <p className="mt-2 text-sm text-[#78939d]">
              {complaint.location}
            </p>

          {complaint.photo && (
            <img
              src={complaint.photo}
              alt="Reported civic issue"
              className="mt-5 max-h-72 w-full rounded-2xl object-cover"
            />
          )}

          </div>

          <StatusBadge
            status={complaint.status}
          />

        </div>


        {/* TIMELINE */}

        <div className="mt-8">

          <h3 className="font-semibold">
            Complaint Progress
          </h3>


          <div className="mt-6">

            {steps.map(
              (step, index) => {

                const completed =
                  index <=
                  currentIndex;


                return (

                  <div
                    key={step}
                    className="relative flex gap-4"
                  >

                    {index <
                      steps.length - 1 && (

                      <div
                        className={`absolute left-3 top-6 h-12 w-px ${
                          index <
                          currentIndex
                            ? "bg-[#6e927e]"
                            : "bg-[#dce4dc]"
                        }`}
                      />

                    )}


                    <div
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        completed
                          ? "border-[#6e927e] bg-[#6e927e] text-white"
                          : "border-[#ccd7ce] bg-white"
                      }`}
                    >

                      {completed &&
                        "✓"}

                    </div>


                    <div className="pb-8">

                      <p
                        className={`text-sm font-semibold ${
                          completed
                            ? "text-[#45697b]"
                            : "text-[#9aa8a9]"
                        }`}
                      >
                        {step}
                      </p>

                    </div>

                  </div>

                );

              }
            )}

          </div>

        </div>


        <div className="border-t border-[#edf0eb] pt-5">

          <h3 className="font-semibold">
            Description
          </h3>

          <p className="mt-2 text-sm leading-6 text-[#78939d]">
            {complaint.description}
          </p>

        </div>

      </div>

    </div>

  );
}


// ============================================================
// MAP
// ============================================================

function MapPage({
  t,
  navigate,
  userLocation,
  nearbyComplaints,
  onEnableLocation,
}: {
  t: any;
  navigate: (page: Page) => void;
  userLocation: { latitude: number; longitude: number } | null;
  nearbyComplaints: Complaint[];
  onEnableLocation: () => void;
}) {
  const mapUrl = userLocation
    ? `https://www.google.com/maps?q=${userLocation.latitude},${userLocation.longitude}&z=14&output=embed`
    : "https://www.google.com/maps?q=Pune,Maharashtra&z=12&output=embed";

  return (
    <div>
      <PageTitle
        title={t.map}
        subtitle="See your location and civic complaints around you."
        onBack={() => navigate("home")}
      />

      {!userLocation && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#dce6dc] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Location is off</p>
            <p className="mt-1 text-xs text-[#78939d]">Enable location to see nearby complaints.</p>
          </div>
          <button type="button" onClick={onEnableLocation} className="rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white">Enable Location</button>
        </div>
      )}

      <div className="overflow-hidden rounded-[28px] border border-[#dce6dc] bg-white shadow-sm">
        <iframe
          title="CivicConnect Google Map"
          src={mapUrl}
          className="h-[430px] w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <div className="mt-5 rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-['Playfair_Display'] text-2xl font-semibold">Nearby Complaints</h2>
            <p className="mt-1 text-sm text-[#78939d]">Complaints reported within approximately 1 km of your location.</p>
          </div>
          <span className="rounded-full bg-[#edf4ed] px-3 py-1 text-xs font-bold text-[#668a81]">{nearbyComplaints.length}</span>
        </div>

        <div className="mt-5 space-y-3">
          {nearbyComplaints.length === 0 ? (
            <div className="rounded-2xl bg-[#f7f9f5] p-5 text-sm text-[#78939d]">No nearby complaints found.</div>
          ) : (
            nearbyComplaints.map((complaint) => (
              <button
                key={complaint.id}
                type="button"
                onClick={() => navigate("complaints")}
                className="w-full rounded-2xl border border-[#e1e8e0] bg-[#fafbf8] p-4 text-left transition hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#8b9da0]">#{complaint.id} · {complaint.category}</p>
                    <p className="mt-1 font-semibold">{complaint.title}</p>
                    <p className="mt-1 text-xs text-[#78939d]">{complaint.location}</p>
                  </div>
                  <StatusBadge status={complaint.status} />
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate("report")}
        className="fixed bottom-24 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-[#45697b] text-2xl text-white shadow-lg lg:bottom-8"
      >
        +
      </button>
    </div>
  );
}


// ============================================================
// PUBLIC FACILITIES
// ============================================================

function FacilitiesPage({
  t,
  userLocation,
  onEnableLocation,
  onBack,
}: {
  t: any;
  userLocation: { latitude: number; longitude: number } | null;
  onEnableLocation: () => void;
  onBack: () => void;
}) {
  const facilityTypes = [
    ["Public Toilets", "public toilet"],
    ["Government Hospitals", "government hospital"],
    ["Government Schools", "government school"],
    ["Police Stations", "police station"],
    ["Ward Offices", "municipal ward office"],
    ["Recycling Centres", "recycling centre"],
  ];

  const mapsSearch = (query: string) => {
    if (!userLocation) return `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
    return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${userLocation.latitude},${userLocation.longitude},14z`;
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title={t.publicFacilities} subtitle="Find important public facilities near your current location." onBack={onBack} />

      {!userLocation && (
        <div className="mb-5 rounded-2xl border border-[#dce6dc] bg-white p-5">
          <p className="font-semibold">Enable location for nearby facilities</p>
          <p className="mt-1 text-sm text-[#78939d]">CivicConnect will use your location only to show nearby public services.</p>
          <button type="button" onClick={onEnableLocation} className="mt-4 rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white">Enable Location</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {facilityTypes.map(([name, query]) => (
          <a
            key={name}
            href={mapsSearch(query)}
            target="_blank"
            rel="noreferrer"
            className="rounded-[24px] border border-[#dce6dc] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8efe8] text-2xl">
              {name === "Public Toilets" ? "🚻" :
               name === "Government Hospitals" ? "🏥" :
               name === "Government Schools" ? "🏫" :
               name === "Police Stations" ? "👮" :
               name === "Ward Offices" ? "🏛️" : "♻️"}
            </div>
            <h3 className="mt-4 font-semibold">{name}</h3>
            <p className="mt-1 text-xs text-[#78939d]">Open nearby results in Google Maps →</p>
          </a>
        ))}
      </div>

      {userLocation && (
        <div className="mt-5 overflow-hidden rounded-[28px] border border-[#dce6dc] bg-white shadow-sm">
          <iframe
            title="Nearby public facilities map"
            src={`https://www.google.com/maps?q=${userLocation.latitude},${userLocation.longitude}&z=14&output=embed`}
            className="h-[430px] w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
    </div>
  );
}


// ============================================================
// HELP CENTER
// ============================================================

function HelpCenterPage({
  user,
  postgresUserId,
  language,
  t,
  navigate,
}: {
  user: any;
  postgresUserId: number | null;
  language: Language;
  t: any;
  navigate: (page: Page) => void;
}) {
  const [category, setCategory] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const categories = [
    ["photo", t.cantUploadPhoto],
    ["complaint-submit", t.complaintNotSubmitting],
    ["login", t.loginProblem],
    ["location", t.locationProblem],
    ["complaint-status", t.complaintStatusProblem],
    ["information", t.incorrectInformation],
    ["app-glitch", t.appGlitch],
    ["other", t.other],
  ];

  const submitHelpRequest = async () => {
    setError("");

    if (!postgresUserId) {
      setError("Please sign in again before submitting a help request.");
      return;
    }

    if (!category || !subject.trim() || !message.trim()) {
      setError("Please select an issue, enter a subject and describe the problem.");
      return;
    }

    try {
      setSubmitting(true);
      await api.post("/help-requests", {
        user_id: postgresUserId,
        name: user?.displayName || "Citizen",
        email: user?.email || "",
        category,
        subject: subject.trim(),
        message: message.trim(),
      });

      setSubmitted(true);
      setCategory("");
      setSubject("");
      setMessage("");
    } catch (err) {
      console.error(err);
      setError("Unable to submit your request right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle
        title={t.helpCenter}
        subtitle={t.howCanWeHelp}
        onBack={() => navigate("home")}
      />

      <div className="rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm sm:p-8">
        {submitted ? (
          <div className="rounded-2xl border border-[#cddfd5] bg-[#eef7f1] p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg text-[#55786b]">✓</div>
            <h2 className="mt-4 font-['Playfair_Display'] text-2xl font-semibold text-[#45697b]">{t.requestSubmitted}</h2>
            <p className="mt-2 text-sm leading-6 text-[#78939d]">{t.teamReviewMessage}</p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-5 rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white"
            >
              {t.submitRequest}
            </button>
          </div>
        ) : (
          <>
            <label className="block text-sm font-semibold text-[#45697b]">{t.selectIssue}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-2 w-full rounded-xl border border-[#dce6dc] bg-[#fbfcf8] px-4 py-3 text-sm text-[#45697b] outline-none focus:border-[#6e927e]"
            >
              <option value="">{t.selectIssue}</option>
              {categories.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>

            <label className="mt-5 block text-sm font-semibold text-[#45697b]">{t.subject}</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t.subject}
              className="mt-2 w-full rounded-xl border border-[#dce6dc] bg-[#fbfcf8] px-4 py-3 text-sm text-[#45697b] outline-none placeholder:text-[#9aabad] focus:border-[#6e927e]"
            />

            <label className="mt-5 block text-sm font-semibold text-[#45697b]">{t.describeProblem}</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.describeProblem}
              rows={6}
              className="mt-2 w-full resize-none rounded-xl border border-[#dce6dc] bg-[#fbfcf8] px-4 py-3 text-sm leading-6 text-[#45697b] outline-none placeholder:text-[#9aabad] focus:border-[#6e927e]"
            />

            {error && (
              <div className="mt-4 rounded-xl border border-[#ead4d0] bg-[#fff5f3] px-4 py-3 text-sm text-[#a25c52]">{error}</div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={submitHelpRequest}
              className="mt-6 w-full rounded-xl bg-[#45697b] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3b5d6e] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : t.submitRequest}
            </button>
          </>
        )}
      </div>
    </div>
  );
}


// ============================================================
// PROFILE
// ============================================================

function ProfilePage({
  user,
  language,
  setLanguage,
  onLogout,
  navigate,
  t,
}: {
  user: any;
  language: Language;
  setLanguage: (
    language: Language
  ) => void;
  onLogout: () => void;
  navigate: (page: Page) => void;
  t: any;
}) {

  return (

    <div className="mx-auto max-w-2xl">

      <PageTitle
        title={t.profile}
        subtitle="Your CivicConnect account"
        onBack={() =>
          navigate("home")
        }
      />


      <div className="rounded-[28px] border border-[#dce6dc] bg-white p-6 shadow-sm">

        <div className="flex items-center gap-4 border-b border-[#edf0eb] pb-6">

          {user?.photoURL ? (

            <img
              src={user.photoURL}
              alt="Profile"
              className="h-16 w-16 rounded-full object-cover"
            />

          ) : (

            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e7eee7] text-xl text-[#668a81]">
              ●
            </div>

          )}


          <div>

            <h2 className="font-semibold">
              {user?.displayName ||
                "Citizen"}
            </h2>

            <p className="mt-1 text-sm text-[#78939d]">
              {user?.email}
            </p>

          </div>

        </div>


        {/* LANGUAGE */}

        <div className="mt-6">

          <p className="text-sm font-semibold">
            Language
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2">

            {[
              ["english", "English"],
              ["hindi", "हिन्दी"],
              ["marathi", "मराठी"],
            ].map(
              ([id, label]) => (

                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    setLanguage(
                      id as Language
                    )
                  }
                  className={`rounded-xl border py-3 text-xs font-semibold ${
                    language === id
                      ? "border-[#6e927e] bg-[#edf4ed] text-[#45697b]"
                      : "border-[#dce6dc]"
                  }`}
                >
                  {label}
                </button>

              )
            )}

          </div>

        </div>


        {/* COMPLAINTS */}

        <button
          type="button"
          onClick={() =>
            navigate("complaints")
          }
          className="mt-6 flex w-full items-center justify-between rounded-xl bg-[#f5f7f2] p-4 text-sm font-semibold"
        >
          {t.myComplaints}
          →
        </button>


        {/* LOGOUT */}

        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex w-full items-center justify-center rounded-xl border border-[#e4d5cf] bg-[#fbf3ef] py-3 text-sm font-semibold text-[#a56f59]"
        >
          {t.logout}
        </button>

      </div>

    </div>

  );
}


// ============================================================
// MUNICIPAL DASHBOARD
// ============================================================

function MunicipalDashboard({
  user,
  complaints,
  announcements,
  onUpdateStatus,
  onCreateAnnouncement,
  onEditAnnouncement,
  onDeleteAnnouncement,
  onLogout,
  theme,
  setTheme,
}: {
  user: any;
  complaints: Complaint[];
  announcements: MunicipalAnnouncement[];
  onUpdateStatus: (
    complaintId: string,
    status: "Submitted" | "In Progress" | "Completed",
    progressDescription?: string
  ) => void;
  onCreateAnnouncement: (
    title: string,
    description: string,
    area: string
  ) => Promise<void>;
  onEditAnnouncement: (
    announcementId: number,
    title: string,
    description: string,
    area: string
  ) => Promise<void>;
  onDeleteAnnouncement: (announcementId: number) => Promise<void>;
  onLogout: () => void;
  theme: "light" | "soft";
  setTheme: (theme: "light" | "soft") => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [complaintTab, setComplaintTab] =
    useState<"received" | "tracking" | "completed">("received");
  const [activeSection, setActiveSection] =
    useState<"complaints" | "updates" | "analytics" | "settings">("complaints");

  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [progressDraft, setProgressDraft] = useState("");
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateDescription, setUpdateDescription] = useState("");
  const [updateArea, setUpdateArea] = useState("");
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<number | null>(null);
  const [settingsMessage, setSettingsMessage] = useState("");

  const total = complaints.length;
  const submitted = complaints.filter(c => c.status === "Submitted").length;
  const inProgress = complaints.filter(c => c.status === "In Progress").length;
  const completed = complaints.filter(c => c.status === "Completed").length;

  const areaCounts = complaints.reduce<Record<string, number>>((acc, c) => {
    const area = c.area || c.location || "Unknown";
    acc[area] = (acc[area] || 0) + 1;
    return acc;
  }, {});

  const categoryCounts = complaints.reduce<Record<string, number>>((acc, c) => {
    acc[c.category] = (acc[c.category] || 0) + 1;
    return acc;
  }, {});

  const sortedAreas = Object.entries(areaCounts).sort((a, b) => b[1] - a[1]);
  const sortedCategories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
  const maxArea = Math.max(1, ...sortedAreas.map(([, value]) => value));
  const maxCategory = Math.max(1, ...sortedCategories.map(([, value]) => value));

  const last7Days = useMemo(() => {
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now);
      day.setDate(now.getDate() - (6 - index));
      day.setHours(0, 0, 0, 0);
      return day;
    });
    const keyFor = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const counts = new Map<string, number>(days.map(day => [keyFor(day), 0]));

    complaints.forEach(complaint => {
      const rawDate = complaint.createdAt || complaint.date;
      if (!rawDate) return;
      const parsed = new Date(rawDate);
      if (Number.isNaN(parsed.getTime())) return;
      const key = keyFor(parsed);
      if (counts.has(key)) counts.set(key, (counts.get(key) || 0) + 1);
    });

    return days.map(day => ({
      label: day.toLocaleDateString("en-IN", { weekday: "short" }),
      value: counts.get(keyFor(day)) || 0,
      date: keyFor(day),
    }));
  }, [complaints]);

  const displayedComplaints =
    complaintTab === "received"
      ? complaints.filter(c => c.status === "Submitted")
      : complaintTab === "tracking"
      ? complaints.filter(c => c.status === "In Progress")
      : complaints.filter(c => c.status === "Completed");

  const selectedComplaint =
    complaints.find(c => c.id === selectedComplaintId) || null;

  const selectComplaint = (complaint: Complaint) => {
    setSelectedComplaintId(complaint.id);
    setProgressDraft(complaint.progressDescription || "");
  };

  const saveStatus = async (
    complaint: Complaint,
    status: "Submitted" | "In Progress" | "Completed"
  ) => {
    await onUpdateStatus(
      complaint.id,
      status,
      progressDraft.trim()
    );
  };

  const startEditAnnouncement = (announcement: MunicipalAnnouncement) => {
    setEditingAnnouncementId(announcement.announcement_id);
    setUpdateTitle(announcement.title);
    setUpdateDescription(announcement.description);
    setUpdateArea(announcement.area);
  };

  const resetAnnouncementForm = () => {
    setEditingAnnouncementId(null);
    setUpdateTitle("");
    setUpdateDescription("");
    setUpdateArea("");
  };

  const saveAnnouncement = async () => {
    if (!updateTitle.trim() || !updateDescription.trim()) return;

    if (editingAnnouncementId !== null) {
      await onEditAnnouncement(
        editingAnnouncementId,
        updateTitle.trim(),
        updateDescription.trim(),
        updateArea.trim()
      );
    } else {
      await onCreateAnnouncement(
        updateTitle.trim(),
        updateDescription.trim(),
        updateArea.trim()
      );
    }

    resetAnnouncementForm();
  };

  const shellBg = theme === "soft" ? "bg-[#eef4ed]" : "bg-[#f7f8e9]";
  const panelBg = theme === "soft" ? "bg-[#f8fbf7]" : "bg-white";

  const sidebarItems = [
    { id: "complaints" as const, label: "Complaints", icon: "📋" },
    { id: "updates" as const, label: "Updates", icon: "📢" },
    { id: "analytics" as const, label: "Analytics", icon: "📊" },
    { id: "settings" as const, label: "Settings", icon: "⚙️" },
  ];

  return (
    <div className={`min-h-screen ${shellBg} text-[#45697b] transition-colors`}>
      <div className="flex min-h-screen">

        {/* COLLAPSIBLE SIDEBAR */}
        <aside
          className={`sticky top-0 z-40 flex h-screen shrink-0 flex-col border-r border-[#dce6dc] bg-white/95 shadow-[8px_0_30px_rgba(69,105,123,0.06)] backdrop-blur transition-all duration-300 ${
            sidebarOpen ? "w-64" : "w-[76px]"
          }`}
        >
          <div className="flex h-[76px] items-center border-b border-[#edf0eb] px-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ed] text-xl text-[#45697b] transition hover:bg-[#e2eee4]"
              aria-label="Toggle menu"
            >
              ☰
            </button>

            {sidebarOpen && (
              <div className="ml-3 min-w-0">
                <h1 className="font-['Playfair_Display'] text-lg font-bold">
                  Civic<span className="text-[#6e927e]">Connect</span>
                </h1>
                <p className="text-[9px] tracking-[0.14em] text-[#78939d]">
                  MUNICIPAL AUTHORITY
                </p>
              </div>
            )}
          </div>

          <nav className="flex-1 space-y-2 p-3">
            {sidebarItems.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex w-full items-center rounded-2xl px-3 py-3 text-left text-sm font-semibold transition ${
                  activeSection === item.id
                    ? "bg-[#45697b] text-white shadow-[0_8px_20px_rgba(69,105,123,0.16)]"
                    : "text-[#617a82] hover:bg-[#edf4ed]"
                } ${sidebarOpen ? "gap-3" : "justify-center"}`}
                title={!sidebarOpen ? item.label : undefined}
              >
                <span className="text-lg">{item.icon}</span>
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            ))}
          </nav>

          <div className="border-t border-[#edf0eb] p-3">
            <button
              type="button"
              onClick={onLogout}
              className={`flex w-full items-center rounded-2xl border border-[#dce6dc] bg-[#f7f8e9] px-3 py-3 text-sm font-semibold text-[#668a81] ${
                sidebarOpen ? "gap-3" : "justify-center"
              }`}
              title={!sidebarOpen ? "Sign out" : undefined}
            >
              <span>↪</span>
              {sidebarOpen && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* MAIN DASHBOARD */}
        <div className="min-w-0 flex-1">
          <header className="border-b border-[#dce6dc] bg-white/80 px-5 py-4 backdrop-blur">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#78939d]">
                  Municipal Authority
                </p>
                <h2 className="mt-1 font-['Playfair_Display'] text-2xl font-semibold">
                  {activeSection === "complaints"
                    ? "Complaints"
                    : activeSection === "updates"
                    ? "Updates"
                    : activeSection === "analytics"
                    ? "Analytics"
                    : "Settings"}
                </h2>
              </div>

              <div className="hidden items-center gap-3 sm:flex">
                <div className="rounded-2xl border border-[#dce6dc] bg-[#f7f8e9] px-4 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-[#8b9da0]">
                    Officer
                  </p>
                  <p className="text-sm font-semibold">
                    {user?.displayName || "Municipal Officer"}
                  </p>
                </div>
              </div>
            </div>
          </header>

          <main className="p-4 sm:p-6 lg:p-8">

            {/* COMPLAINTS */}
            {activeSection === "complaints" && (
              <>
                <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ["Total Complaints", total, "bg-[#edf4ed]"],
                    ["Complaints Received", submitted, "bg-[#f7f1e7]"],
                    ["In Progress", inProgress, "bg-[#edf1f4]"],
                    ["Completed", completed, "bg-[#edf4ed]"],
                  ].map(([label, value, bg]) => (
                    <div key={label as string} className={`rounded-[24px] border border-[#dce6dc] ${bg} p-5`}>
                      <p className="text-xs font-semibold text-[#78939d]">{label}</p>
                      <p className="mt-2 text-3xl font-bold text-[#45697b]">{value}</p>
                    </div>
                  ))}
                </div>

                <div className={`${panelBg} rounded-[28px] border border-[#dce6dc] p-5 shadow-sm sm:p-6`}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-semibold">Complaint Management</h3>
                      <p className="mt-1 text-sm text-[#78939d]">
                        Review citizen complaints and manage their lifecycle.
                      </p>
                    </div>

                    <div className="flex rounded-2xl bg-[#edf4ed] p-1">
                      {[
                        ["received", "Complaints Received"],
                        ["tracking", "Tracking"],
                        ["completed", "Completed"],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setComplaintTab(id as typeof complaintTab)}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition sm:px-4 ${
                            complaintTab === id
                              ? "bg-white text-[#45697b] shadow-sm"
                              : "text-[#78939d]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {displayedComplaints.length === 0 ? (
                    <div className="mt-6 rounded-2xl bg-[#f7f8e9] p-10 text-center">
                      <div className="text-3xl">✓</div>
                      <p className="mt-3 text-sm font-semibold text-[#617a82]">
                        No complaints in this section.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-4">
                      {displayedComplaints.map(complaint => (
                        <div
                          key={complaint.id}
                          className="overflow-hidden rounded-[24px] border border-[#dce6dc] bg-white"
                        >
                          <div className="grid gap-0 lg:grid-cols-[190px_1fr]">
                            {complaint.photo ? (
                              <img
                                src={complaint.photo}
                                alt="Citizen complaint"
                                className="h-48 w-full object-cover lg:h-full"
                              />
                            ) : (
                              <div className="flex min-h-48 items-center justify-center bg-[#edf4ed] text-4xl">
                                📷
                              </div>
                            )}

                            <div className="p-5">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-full bg-[#edf4ed] px-3 py-1 text-xs font-semibold">
                                      #{complaint.id}
                                    </span>
                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                      complaint.status === "Completed"
                                        ? "bg-[#e8f3e9] text-[#5f7f65]"
                                        : complaint.status === "In Progress"
                                        ? "bg-[#edf1f4] text-[#607b86]"
                                        : "bg-[#f7f1e7] text-[#a2763e]"
                                    }`}>
                                      {complaint.status}
                                    </span>
                                  </div>
                                  <h4 className="mt-3 text-lg font-semibold">
                                    {complaint.title}
                                  </h4>
                                </div>

                                <span className="text-xs text-[#8b9da0]">
                                  Received {complaint.date}
                                </span>
                              </div>

                              <p className="mt-3 text-sm leading-6 text-[#617a82]">
                                {complaint.description}
                              </p>

                              <div className="mt-4 grid gap-2 text-xs text-[#78939d] sm:grid-cols-2">
                                <span>📍 {complaint.location}</span>
                                <span>Area: {complaint.area || "Not specified"}</span>
                                <span>👤 {complaint.citizenName || `Citizen #${complaint.userId}`}</span>
                                <span>✉ {complaint.citizenEmail || "Email unavailable"}</span>
                              </div>

                              {complaint.status === "In Progress" && complaint.progressDescription && (
                                <div className="mt-4 rounded-2xl bg-[#edf4ed] p-4">
                                  <p className="text-xs font-semibold text-[#668a81]">
                                    Current Progress
                                  </p>
                                  <p className="mt-1 text-sm leading-6 text-[#617a82]">
                                    {complaint.progressDescription}
                                  </p>
                                </div>
                              )}

                              <div className="mt-5 flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => selectComplaint(complaint)}
                                  className="rounded-xl bg-[#45697b] px-4 py-2 text-xs font-semibold text-white"
                                >
                                  Manage Complaint
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedComplaint && (
                  <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#314548]/30 p-3 backdrop-blur-sm sm:items-center">
                    <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#78939d]">
                            Complaint #{selectedComplaint.id}
                          </p>
                          <h3 className="mt-1 text-xl font-semibold">
                            {selectedComplaint.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedComplaintId(null)}
                          className="rounded-xl bg-[#edf4ed] px-3 py-2 text-sm"
                        >
                          ✕
                        </button>
                      </div>

                      {selectedComplaint.photo && (
                        <img
                          src={selectedComplaint.photo}
                          alt="Complaint"
                          className="mt-5 max-h-64 w-full rounded-2xl object-cover"
                        />
                      )}

                      <div className="mt-5 grid gap-3 rounded-2xl bg-[#f7f8e9] p-4 text-sm">
                        <p><strong>Citizen:</strong> {selectedComplaint.citizenName || `Citizen #${selectedComplaint.userId}`}</p>
                        <p><strong>Contact:</strong> {selectedComplaint.citizenEmail || "Unavailable"} {selectedComplaint.citizenPhone ? `• ${selectedComplaint.citizenPhone}` : ""}</p>
                        <p><strong>Location:</strong> {selectedComplaint.location}</p>
                        <p><strong>Received:</strong> {selectedComplaint.date}</p>
                      </div>

                      <div className="mt-5">
                        <label className="text-sm font-semibold">Complaint Status</label>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {(["Submitted", "In Progress", "Completed"] as const).map(status => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => saveStatus(selectedComplaint, status)}
                              className={`rounded-xl border px-3 py-3 text-xs font-semibold ${
                                selectedComplaint.status === status
                                  ? "border-[#45697b] bg-[#45697b] text-white"
                                  : "border-[#dce6dc] bg-white text-[#617a82]"
                              }`}
                            >
                              {status === "Submitted" ? "Received" : status}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5">
                        <label className="text-sm font-semibold">
                          Progress / Action Taken
                        </label>
                        <textarea
                          rows={4}
                          value={progressDraft}
                          onChange={e => setProgressDraft(e.target.value)}
                          placeholder="Describe what has been done or what is currently in progress..."
                          className="mt-2 w-full rounded-2xl border border-[#dce6dc] bg-[#f7f8e9] px-4 py-3 text-sm outline-none focus:border-[#6e927e]"
                        />
                        <button
                          type="button"
                          onClick={() => saveStatus(selectedComplaint, selectedComplaint.status)}
                          className="mt-3 rounded-xl bg-[#6e927e] px-5 py-3 text-sm font-semibold text-white"
                        >
                          Save Progress
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* UPDATES */}
            {activeSection === "updates" && (
              <div className={`${panelBg} rounded-[28px] border border-[#dce6dc] p-5 shadow-sm sm:p-6`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold">Municipal Updates</h3>
                    <p className="mt-1 text-sm text-[#78939d]">
                      Publish text updates that appear on the citizen side.
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-[24px] bg-[#f7f8e9] p-5">
                  <h4 className="font-semibold">
                    {editingAnnouncementId !== null ? "Edit Update" : "Create Update"}
                  </h4>

                  <div className="mt-4 grid gap-3">
                    <input
                      value={updateTitle}
                      onChange={e => setUpdateTitle(e.target.value)}
                      placeholder="Update title"
                      className="rounded-xl border border-[#dce6dc] bg-white px-4 py-3 text-sm outline-none"
                    />
                    <textarea
                      value={updateDescription}
                      onChange={e => setUpdateDescription(e.target.value)}
                      placeholder="Write the notification/update..."
                      rows={4}
                      className="rounded-xl border border-[#dce6dc] bg-white px-4 py-3 text-sm outline-none"
                    />
                    <input
                      value={updateArea}
                      onChange={e => setUpdateArea(e.target.value)}
                      placeholder="Area (optional, e.g. Dhayari)"
                      className="rounded-xl border border-[#dce6dc] bg-white px-4 py-3 text-sm outline-none"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={saveAnnouncement}
                        className="rounded-xl bg-[#45697b] px-5 py-3 text-sm font-semibold text-white"
                      >
                        {editingAnnouncementId !== null ? "Save Changes" : "Publish Update"}
                      </button>
                      {editingAnnouncementId !== null && (
                        <button
                          type="button"
                          onClick={resetAnnouncementForm}
                          className="rounded-xl border border-[#dce6dc] px-5 py-3 text-sm font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  {announcements.length === 0 ? (
                    <div className="rounded-2xl bg-[#f7f8e9] p-8 text-center text-sm text-[#78939d]">
                      No updates published yet.
                    </div>
                  ) : (
                    announcements.map(announcement => (
                      <div key={announcement.announcement_id} className="rounded-2xl border border-[#dce6dc] bg-white p-5">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <h4 className="font-semibold">{announcement.title}</h4>
                            <p className="mt-2 text-sm leading-6 text-[#617a82]">
                              {announcement.description}
                            </p>
                            <p className="mt-2 text-xs text-[#8b9da0]">
                              {announcement.area || "City-wide"} • {announcement.date}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-2">
                            <button
                              type="button"
                              onClick={() => startEditAnnouncement(announcement)}
                              className="rounded-xl bg-[#edf4ed] px-3 py-2 text-xs font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (window.confirm("Delete this update?")) {
                                  await onDeleteAnnouncement(announcement.announcement_id);
                                }
                              }}
                              className="rounded-xl bg-[#fbefed] px-3 py-2 text-xs font-semibold text-[#a56f59]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ANALYTICS */}
            {activeSection === "analytics" && (
              <div className="space-y-5">
                <div className={`${panelBg} rounded-[28px] border border-[#dce6dc] p-5 shadow-sm sm:p-6`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-semibold">Analytics Overview</h3>
                      <p className="mt-1 text-sm text-[#78939d]">
                        Live visual summaries calculated from complaints saved in PostgreSQL.
                      </p>
                    </div>
                    <span className="rounded-full border border-[#cddfd5] bg-[#eef7f1] px-3 py-1.5 text-xs font-semibold text-[#55786b]">
                      {complaints.length} records
                    </span>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      { label: "Total complaints", value: total, foot: "All recorded issues" },
                      { label: "Received", value: submitted, foot: `${total ? Math.round((submitted / total) * 100) : 0}% of total` },
                      { label: "In progress", value: inProgress, foot: `${total ? Math.round((inProgress / total) * 100) : 0}% of total` },
                      { label: "Completion rate", value: `${total ? Math.round((completed / total) * 100) : 0}%`, foot: `${completed} completed` },
                    ].map((item) => (
                      <div key={item.label} className="rounded-2xl border border-[#e4ebe3] bg-[#f8faf6] p-4">
                        <p className="text-xs font-medium text-[#78939d]">{item.label}</p>
                        <p className="mt-2 text-3xl font-bold tracking-tight text-[#45697b]">{item.value}</p>
                        <p className="mt-1 text-xs text-[#8b9da0]">{item.foot}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 xl:grid-cols-2">
                  <TrendLineChart data={last7Days} />
                  <StatusDonutChart
                    total={total}
                    items={[
                      { label: "Received", value: submitted, color: "#b98b50" },
                      { label: "In progress", value: inProgress, color: "#607f8a" },
                      { label: "Completed", value: completed, color: "#6e927e" },
                    ]}
                  />
                </div>

                <div className="grid gap-5 xl:grid-cols-2">
                  <HorizontalBarChart
                    title="Complaints by area"
                    description="Areas with the highest complaint volume."
                    data={sortedAreas.slice(0, 7).map(([label, value]) => ({ label, value: Number(value) }))}
                    color="#45697b"
                  />
                  <HorizontalBarChart
                    title="Complaints by issue type"
                    description="Compare the types of civic issues reported."
                    data={sortedCategories.slice(0, 7).map(([label, value]) => ({ label, value: Number(value) }))}
                    color="#6e927e"
                  />
                </div>

                <div className={`${panelBg} rounded-[24px] border border-[#dce6dc] px-5 py-4 text-xs leading-5 text-[#78939d]`}>
                  <strong className="text-[#45697b]">How to read these charts:</strong> values come from the complaints currently returned by the backend. The 7-day trend uses each complaint's stored date; missing or invalid dates are not fabricated.
                </div>
              </div>
            )}

            {/* SETTINGS */}
            {activeSection === "settings" && (
              <div className="space-y-5">
                <div className={`${panelBg} rounded-[28px] border border-[#dce6dc] p-5 shadow-sm sm:p-6`}>
                  <h3 className="text-xl font-semibold">Dashboard Settings</h3>
                  <p className="mt-1 text-sm text-[#78939d]">
                    Manage your municipal dashboard preferences.
                  </p>

                  {settingsMessage && (
                    <div className="mt-4 rounded-xl bg-[#edf4ed] px-4 py-3 text-sm text-[#668a81]">
                      {settingsMessage}
                    </div>
                  )}

                  <div className="mt-6 space-y-4">
                    <div className="flex flex-col gap-3 rounded-2xl border border-[#dce6dc] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">Theme</p>
                        <p className="text-xs text-[#78939d]">Change the dashboard background style.</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTheme("light");
                            localStorage.setItem("civicconnect-municipal-theme", "light");
                          }}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold ${theme === "light" ? "bg-[#45697b] text-white" : "bg-[#edf4ed]"}`}
                        >
                          Default
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTheme("soft");
                            localStorage.setItem("civicconnect-municipal-theme", "soft");
                          }}
                          className={`rounded-xl px-4 py-2 text-xs font-semibold ${theme === "soft" ? "bg-[#6e927e] text-white" : "bg-[#edf4ed]"}`}
                        >
                          Soft Green
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 rounded-2xl border border-[#dce6dc] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">Password</p>
                        <p className="text-xs text-[#78939d]">Send a password reset link to the municipal account email.</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user?.email) return;
                          try {
                            await sendPasswordResetEmail(auth, user.email);
                            setSettingsMessage("Password reset email sent.");
                          } catch {
                            setSettingsMessage("Unable to send the password reset email.");
                          }
                        }}
                        className="rounded-xl bg-[#45697b] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Change Password
                      </button>
                    </div>

                    <div className="rounded-2xl border border-[#dce6dc] p-4">
                      <p className="font-semibold">Municipal Account</p>
                      <p className="mt-1 text-sm text-[#78939d]">
                        {user?.displayName || "Municipal Officer"} • {user?.email || "No email"}
                      </p>
                      <button
                        type="button"
                        onClick={onLogout}
                        className="mt-4 rounded-xl border border-[#e4d5cf] bg-[#fbf3ef] px-4 py-2 text-xs font-semibold text-[#a56f59]"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </main>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// ANALYTICS CHARTS (SVG — no extra charting package required)
// ============================================================

type AnalyticsDatum = { label: string; value: number };

function HorizontalBarChart({
  title,
  description,
  data,
  color,
}: {
  title: string;
  description: string;
  data: AnalyticsDatum[];
  color: string;
}) {
  const maxValue = Math.max(1, ...data.map(item => item.value));
  const chartHeight = Math.max(130, 54 + data.length * 38);
  const plotLeft = 178;
  const plotWidth = 390;
  const plotTop = 30;
  const plotBottom = chartHeight - 18;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="min-w-0 rounded-[28px] border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-6">
      <h4 className="font-semibold text-[#45697b]">{title}</h4>
      <p className="mt-1 text-xs text-[#78939d]">{description}</p>
      {data.length === 0 ? (
        <div className="mt-5 flex min-h-36 items-center justify-center rounded-2xl bg-[#f8faf6] text-sm text-[#78939d]">
          No complaint data available yet.
        </div>
      ) : (
        <div className="mt-4 w-full overflow-hidden">
          <svg viewBox={`0 0 640 ${chartHeight}`} role="img" aria-label={title} className="h-auto w-full">
            {ticks.map(tick => {
              const x = plotLeft + tick * plotWidth;
              return (
                <g key={tick}>
                  <line x1={x} x2={x} y1={plotTop} y2={plotBottom} stroke="#e8eee7" strokeDasharray="3 4" />
                  <text x={x} y="17" fill="#8b9da0" fontSize="10" textAnchor="middle">{Math.round(maxValue * tick)}</text>
                </g>
              );
            })}
            {data.map((item, index) => {
              const y = 34 + index * 38;
              const width = (item.value / maxValue) * plotWidth;
              const shortLabel = item.label.length > 22 ? `${item.label.slice(0, 21)}…` : item.label;
              return (
                <g key={item.label}>
                  <title>{`${item.label}: ${item.value}`}</title>
                  <text x="8" y={y + 12} fill="#617a82" fontSize="11">
                    {shortLabel}
                  </text>
                  <rect x={plotLeft} y={y + 18} width={plotWidth} height="11" rx="5.5" fill="#f0f3ef" />
                  <rect x={plotLeft} y={y + 18} width={Math.max(item.value > 0 ? 3 : 0, width)} height="11" rx="5.5" fill={color} />
                  <text x={Math.min(625, plotLeft + width + 9)} y={y + 27} fill="#45697b" fontSize="11" fontWeight="600">{item.value}</text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}

function TrendLineChart({ data }: { data: (AnalyticsDatum & { date: string })[] }) {
  const maxValue = Math.max(1, ...data.map(item => item.value));
  const left = 48;
  const right = 590;
  const top = 22;
  const bottom = 166;
  const xFor = (index: number) => left + (data.length <= 1 ? 0 : (index * (right - left)) / (data.length - 1));
  const yFor = (value: number) => bottom - (value / maxValue) * (bottom - top);
  const points = data.map((item, index) => `${xFor(index)},${yFor(item.value)}`).join(" ");
  const areaPoints = data.length ? `${left},${bottom} ${points} ${right},${bottom}` : "";

  return (
    <section className="min-w-0 rounded-[28px] border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold text-[#45697b]">Complaint reporting trend</h4>
          <p className="mt-1 text-xs text-[#78939d]">Complaints created over the last 7 days.</p>
        </div>
        <span className="rounded-full bg-[#edf4ed] px-3 py-1.5 text-xs font-semibold text-[#668a81]">7-day view</span>
      </div>
      {data.every(item => item.value === 0) ? (
        <div className="mt-5 flex min-h-44 items-center justify-center rounded-2xl bg-[#f8faf6] px-4 text-center text-sm text-[#78939d]">
          No complaints have been recorded in the last 7 days.
        </div>
      ) : (
        <div className="mt-4 w-full overflow-hidden">
          <svg viewBox="0 0 620 218" role="img" aria-label="Complaint reporting trend for the last seven days" className="h-auto w-full">
            {[0, 0.5, 1].map(tick => {
              const y = bottom - tick * (bottom - top);
              return (
                <g key={tick}>
                  <line x1={left} x2={right} y1={y} y2={y} stroke="#e8eee7" strokeDasharray="4 4" />
                  <text x="34" y={y + 4} fill="#8b9da0" fontSize="10" textAnchor="end">{Math.round(maxValue * tick)}</text>
                </g>
              );
            })}
            <polygon points={areaPoints} fill="#6e927e" opacity="0.13" />
            <polyline points={points} fill="none" stroke="#45697b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {data.map((item, index) => (
              <g key={item.date}>
                <title>{`${item.date}: ${item.value} complaints`}</title>
                <circle cx={xFor(index)} cy={yFor(item.value)} r="5" fill="#ffffff" stroke="#45697b" strokeWidth="3" />
                <text x={xFor(index)} y="194" fill="#78939d" fontSize="11" textAnchor="middle">{item.label}</text>
                <text x={xFor(index)} y={Math.max(13, yFor(item.value) - 11)} fill="#45697b" fontSize="10" fontWeight="600" textAnchor="middle">{item.value}</text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}

function StatusDonutChart({
  total,
  items,
}: {
  total: number;
  items: { label: string; value: number; color: string }[];
}) {
  const radius = 47;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <section className="min-w-0 rounded-[28px] border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-6">
      <h4 className="font-semibold text-[#45697b]">Complaint status distribution</h4>
      <p className="mt-1 text-xs text-[#78939d]">Share of all complaints by current status.</p>
      {total === 0 ? (
        <div className="mt-5 flex min-h-40 items-center justify-center rounded-2xl bg-[#f8faf6] text-sm text-[#78939d]">No complaint data available yet.</div>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
          <svg viewBox="0 0 140 140" role="img" aria-label="Doughnut chart of complaint statuses" className="h-44 w-44 shrink-0">
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#edf0eb" strokeWidth="17" />
            {items.map(item => {
              const segment = (item.value / total) * circumference;
              const offset = accumulated;
              accumulated += segment;
              return (
                <circle
                  key={item.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="17"
                  strokeDasharray={`${segment} ${circumference - segment}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 70 70)"
                >
                  <title>{`${item.label}: ${item.value}`}</title>
                </circle>
              );
            })}
            <text x="70" y="67" textAnchor="middle" fill="#45697b" fontSize="24" fontWeight="700">{total}</text>
            <text x="70" y="84" textAnchor="middle" fill="#78939d" fontSize="9">TOTAL</text>
          </svg>
          <div className="w-full max-w-xs space-y-4">
            {items.map(item => (
              <div key={item.label} className="flex items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="min-w-0 flex-1 text-sm text-[#617a82]">{item.label}</span>
                <strong className="text-sm text-[#45697b]">{item.value}</strong>
                <span className="w-10 text-right text-xs text-[#8b9da0]">{Math.round((item.value / total) * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}


// ============================================================
// DASHBOARD STAT
// ============================================================

function DashboardStat({
  title,
  value,
}: {
  title: string;
  value: number;
}) {

  return (

    <div className="rounded-[22px] border border-[#dce6dc] bg-white p-5 shadow-sm">

      <p className="text-xs text-[#8b9da0]">
        {title}
      </p>

      <p className="mt-2 text-3xl font-bold">
        {value}
      </p>

    </div>

  );
}


// ============================================================
// BOTTOM NAVIGATION
// ============================================================

function CitizenBottomNav({
  activePage,
  navigate,
  t,
}: {
  activePage: Page;
  navigate: (page: Page) => void;
  t: any;
}) {

  return (

    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#dce6dc] bg-[#f7f8e9]/95 px-4 py-2 backdrop-blur-lg lg:hidden">

      <div className="mx-auto flex max-w-lg items-center justify-between">

        <BottomButton
          icon="⌂"
          label={t.home}
          active={
            activePage === "home"
          }
          onClick={() =>
            navigate("home")
          }
        />


        <BottomButton
          icon="⌖"
          label={t.map}
          active={
            activePage === "map"
          }
          onClick={() =>
            navigate("map")
          }
        />


        <button
          type="button"
          onClick={() =>
            navigate("report")
          }
          className="flex h-14 w-14 -translate-y-4 items-center justify-center rounded-full border-4 border-[#f7f8e9] bg-[#45697b] text-2xl text-white shadow-[0_8px_25px_rgba(69,105,123,0.25)]"
        >
          +
        </button>


        <BottomButton
          icon="◉"
          label={t.profile}
          active={
            activePage === "profile"
          }
          onClick={() =>
            navigate("profile")
          }
        />

      </div>

    </nav>

  );
}


// ============================================================
// BOTTOM BUTTON
// ============================================================

function BottomButton({
  icon,
  label,
  active,
  onClick,
}: {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {

  return (

    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-[60px] flex-col items-center gap-1 rounded-xl px-3 py-1 text-[10px] font-semibold ${
        active
          ? "text-[#45697b]"
          : "text-[#9aa8a9]"
      }`}
    >

      <span className="text-lg">
        {icon}
      </span>

      {label}

    </button>

  );
}


// ============================================================
// STATUS
// ============================================================

function StatusBadge({
  status,
}: {
  status: Complaint["status"];
}) {

  const classes =
    status === "Completed"
      ? "bg-[#e6f0e6] text-[#5b866a]"
      : status === "In Progress"
      ? "bg-[#e8eef5] text-[#54738b]"
      : "bg-[#fbf0dc] text-[#987847]";


  return (

    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${classes}`}
    >
      {status}
    </span>

  );
}


// ============================================================
// PAGE TITLE
// ============================================================

function PageTitle({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {

  return (

    <div className="mb-7">

      {onBack && (

        <button
          type="button"
          onClick={onBack}
          className="mb-4 text-sm font-semibold text-[#668a81]"
        >
          ← Back
        </button>

      )}


      <h1 className="font-['Playfair_Display'] text-3xl font-semibold sm:text-4xl">
        {title}
      </h1>


      {subtitle && (

        <p className="mt-2 text-sm text-[#78939d]">
          {subtitle}
        </p>

      )}

    </div>

  );
}


// ============================================================
// STEP
// ============================================================

function Step({
  number,
  title,
}: {
  number: string;
  title: string;
}) {

  return (

    <div className="flex items-center gap-3">

      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#45697b] text-xs font-bold text-white">
        {number}
      </div>

      <h2 className="font-semibold">
        {title}
      </h2>

    </div>

  );
}


// ============================================================
// SIMPLE PAGE
// ============================================================

function SimplePage({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  children: ReactNode;
}) {

  return (

    <div className="mx-auto max-w-4xl">

      <PageTitle
        title={title}
        subtitle={subtitle}
        onBack={onBack}
      />

      {children}

    </div>

  );
}


// ============================================================
// EMPTY FEATURE
// ============================================================

function EmptyFeature({
  title,
  text,
}: {
  title: string;
  text: string;
}) {

  return (

    <div className="rounded-[28px] border border-dashed border-[#ccd9ce] bg-white/60 p-10 text-center">

      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e8efe8] text-2xl text-[#668a81]">
        +
      </div>

      <h2 className="mt-5 font-['Playfair_Display'] text-2xl font-semibold">
        {title}
      </h2>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#78939d]">
        {text}
      </p>

    </div>

  );
}
export default App;


