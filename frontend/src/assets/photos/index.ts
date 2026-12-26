import type { StaticImageData } from "next/image";
import auditorium from "./auditorium.jpg";
import classroom from "./classroom.jpg";
import communityHallSession from "./community-hall-session.jpg";
import communityKitchen from "./community-kitchen.jpg";
import coworking from "./coworking.jpg";
import heroGroupWork from "./hero-group-work.jpg";
import heroSelfHelpGroup from "./hero-self-help-group.jpg";
import learningTogether from "./learning-together.jpg";
import meetingRoom from "./meeting-room.jpg";
import sewingClass from "./sewing-class.jpg";
import tailoringTraining from "./tailoring-training.jpg";
import trainingCentre from "./training-centre.jpg";
import weavingWorkshop from "./weaving-workshop.jpg";
import womenMeeting from "./women-meeting.jpg";
import computerTraining from "./computer-training.jpg";
import literacyClass from "./literacy-class.jpg";
import communityMeetingPlace from "./community-meeting-place.jpg";
import eveningWorkshop from "./evening-workshop.jpg";
import womenCommunityGroup from "./women-community-group.jpg";
import womenLedBusiness from "./women-led-business.jpg";

/**
 * Photographs used in the interface. Every photo is published under the
 * Creative Commons Attribution 2.0 licence (CC BY 2.0) and is credited on the
 * /credits page. The photos are illustrative: the people shown are not users
 * of this platform and the places are not listings on it.
 */

export interface PhotoCredit {
  title: string;
  creator: string;
  creatorUrl: string;
  license: "CC BY 2.0";
  licenseUrl: string;
  sourceUrl: string;
}

export interface Photo {
  src: StaticImageData;
  alt: string;
  credit: PhotoCredit;
}

const CC_BY_2 = { license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" } as const;

export const PHOTOS = {
  womenMeeting: {
    src: womenMeeting,
    alt: "Women from a rural savings group sitting together and laughing in a classroom",
    credit: { title: "India - Faces - Rural women driving their own change 1 (2229752965)", creator: "McKay Savage from London, UK", creatorUrl: "https://www.flickr.com/people/56796376@N00", sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=23467789", ...CC_BY_2 },
  },
  computerTraining: {
    src: computerTraining,
    alt: "Teachers learning together at computers around a shared table",
    credit: { title: "ShriRamSchoolWikiEducator - 09", creator: "niyam bhushan", creatorUrl: "https://www.flickr.com/photos/40299872@N00", sourceUrl: "https://www.flickr.com/photos/40299872@N00/4033653216", ...CC_BY_2 },
  },
  literacyClass: {
    src: literacyClass,
    alt: "Women sitting in a circle on the floor during a literacy class",
    credit: { title: "Women's Literacy Class 2", creator: "A dynamic education NGO working across Nepal", creatorUrl: "https://www.flickr.com/photos/42411326@N04", sourceUrl: "https://www.flickr.com/photos/42411326@N04/14993356784", ...CC_BY_2 },
  },
  communityMeetingPlace: {
    src: communityMeetingPlace,
    alt: "An empty community meeting room with tables, chairs and a small kitchen",
    credit: { title: "Kenmore Community Meeting Place meeting room and kitchen", creator: "Brisbane City Council", creatorUrl: "https://www.flickr.com/photos/50553864@N06", sourceUrl: "https://www.flickr.com/photos/50553864@N06/6275126988", ...CC_BY_2 },
  },
  eveningWorkshop: {
    src: eveningWorkshop,
    alt: "A speaker talking to a full room of students during a workshop",
    credit: { title: "Linux Workshop Jan 09", creator: "niyam bhushan", creatorUrl: "https://www.flickr.com/photos/40299872@N00", sourceUrl: "https://www.flickr.com/photos/40299872@N00/3188842483", ...CC_BY_2 },
  },
  heroGroupWork: {
    src: heroGroupWork,
    alt: "Young people working in small groups at tables during a workshop",
    credit: { title: "Brainstorming", creator: "drew.harry", creatorUrl: "https://www.flickr.com/photos/31768789@N00", sourceUrl: "https://www.flickr.com/photos/31768789@N00/5392723202", ...CC_BY_2 },
  },
  heroSelfHelpGroup: {
    src: heroSelfHelpGroup,
    alt: "Two women from a self-help group laughing together",
    credit: { title: "Bamari and Bedi, SHG treasurer and president", creator: "Find Your Feet", creatorUrl: "https://www.flickr.com/photos/31042566@N06", sourceUrl: "https://www.flickr.com/photos/31042566@N06/3653878334", ...CC_BY_2 },
  },
  communityHallSession: {
    src: communityHallSession,
    alt: "A large room full of participants at a college workshop session",
    credit: { title: "KamlaNehruCollegeJournoJunction5", creator: "niyam bhushan", creatorUrl: "https://www.flickr.com/photos/40299872@N00", sourceUrl: "https://www.flickr.com/photos/40299872@N00/2882356253", ...CC_BY_2 },
  },
  classroom: {
    src: classroom,
    alt: "An empty classroom with wooden desks, a blackboard and ceiling fans",
    credit: { title: "Classroom", creator: "barry.pousman", creatorUrl: "https://www.flickr.com/photos/27202949@N00", sourceUrl: "https://www.flickr.com/photos/27202949@N00/6130697412", ...CC_BY_2 },
  },
  meetingRoom: {
    src: meetingRoom,
    alt: "A bright meeting room with a long table and blue chairs",
    credit: { title: "Ryhmätyötila 1 / Group meeting room 1", creator: "Hotel Arthur Helsinki", creatorUrl: "https://www.flickr.com/photos/88467564@N06", sourceUrl: "https://www.flickr.com/photos/88467564@N06/9314017942", ...CC_BY_2 },
  },
  auditorium: {
    src: auditorium,
    alt: "Participants with laptops seated in an auditorium with red seats",
    credit: { title: "Linux Kernel Hacker Gathering", creator: "x_jamesmorris", creatorUrl: "https://www.flickr.com/photos/89963685@N00", sourceUrl: "https://www.flickr.com/photos/89963685@N00/3065584017", ...CC_BY_2 },
  },
  weavingWorkshop: {
    src: weavingWorkshop,
    alt: "Hands weaving brightly patterned fabric on a loom",
    credit: { title: "How handwoven dhaka fabric in Nepal is made • ढाका - 2", creator: "OXLAEY.com", creatorUrl: "https://www.flickr.com/photos/97185651@N08", sourceUrl: "https://www.flickr.com/photos/97185651@N08/15779781149", ...CC_BY_2 },
  },
  coworking: {
    src: coworking,
    alt: "An open-plan co-working space with rows of shared desks",
    credit: { title: "Coworking space entrepreneur", creator: "RecondOil", creatorUrl: "https://www.flickr.com/photos/137585906@N04", sourceUrl: "https://www.flickr.com/photos/137585906@N04/38575831604", ...CC_BY_2 },
  },
  trainingCentre: {
    src: trainingCentre,
    alt: "A trainer helping a participant at a computer",
    credit: { title: "Capacity building course for experts from developing countries", creator: "The Official CTBTO Photostream", creatorUrl: "https://www.flickr.com/photos/40662521@N07", sourceUrl: "https://www.flickr.com/photos/40662521@N07/8715121714", ...CC_BY_2 },
  },
  communityKitchen: {
    src: communityKitchen,
    alt: "A community meeting room with tables, chairs and a kitchen",
    credit: { title: "Kenmore Community Meeting Place meeting room and kitchen", creator: "Brisbane City Council", creatorUrl: "https://www.flickr.com/photos/50553864@N06", sourceUrl: "https://www.flickr.com/photos/50553864@N06/6275126988", ...CC_BY_2 },
  },
  womenLedBusiness: {
    src: womenLedBusiness,
    alt: "Women preparing preserved food in jars at a small food business",
    credit: { title: "Najia, right, and employees | Food Canning", creator: "Hand in Hand International", creatorUrl: "https://www.flickr.com/photos/124236632@N06", sourceUrl: "https://www.flickr.com/photos/124236632@N06/17228522266", ...CC_BY_2 },
  },
  tailoringTraining: {
    src: tailoringTraining,
    alt: "Two women at a sewing machine during a tailoring course",
    credit: { title: "New Destiny Tailoring Project", creator: "configmanager", creatorUrl: "https://www.flickr.com/photos/12015751@N00", sourceUrl: "https://www.flickr.com/photos/12015751@N00/4469752307", ...CC_BY_2 },
  },
  womenCommunityGroup: {
    src: womenCommunityGroup,
    alt: "A large group of women at a community workshop, photographed outdoors",
    credit: { title: "WikiGargiJan2k9_16", creator: "niyam bhushan", creatorUrl: "https://www.flickr.com/photos/40299872@N00", sourceUrl: "https://www.flickr.com/photos/40299872@N00/3198620711", ...CC_BY_2 },
  },
  learningTogether: {
    src: learningTogether,
    alt: "A mother and her daughter learning together with a map",
    credit: { title: "Parents and kids learn together", creator: "DFID - UK Department for International Development", creatorUrl: "https://www.flickr.com/photos/14214150@N02", sourceUrl: "https://www.flickr.com/photos/14214150@N02/3677733159", ...CC_BY_2 },
  },
  sewingClass: {
    src: sewingClass,
    alt: "A woman smiling at her sewing machine during a tailoring class",
    credit: { title: "New Destiny Tailoring Project", creator: "configmanager", creatorUrl: "https://www.flickr.com/photos/12015751@N00", sourceUrl: "https://www.flickr.com/photos/12015751@N00/4469783105", ...CC_BY_2 },
  },
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof PHOTOS;

/** Changes made to every photo, as the licence asks us to state. */
export const PHOTO_CHANGES = "Resized and recompressed for the web; cropped to fit the layout on screen.";
